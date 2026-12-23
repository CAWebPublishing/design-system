import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const STORY_FILE = /\.stories\.(?:[cm]?[jt]sx?)$/i;

function storyFiles(root) {
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(root, entry.name);
    if (entry.isDirectory()) return storyFiles(file);
    return entry.isFile() && STORY_FILE.test(entry.name) ? [file] : [];
  });
}

function propertyName(name) {
  if (!name) return null;
  if (ts.isComputedPropertyName(name)) {
    return ts.isStringLiteral(name.expression) || ts.isNumericLiteral(name.expression)
      ? name.expression.text
      : null;
  }
  return ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)
    ? name.text
    : null;
}

function unwrap(expression) {
  let node = expression;
  while (node && (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node) || ts.isNonNullExpression(node) || ts.isTypeAssertionExpression(node))) {
    node = node.expression;
  }
  return node;
}

function commaBetween(source, start, end) {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, true, ts.LanguageVariant.Standard, source.slice(start, end));
  while (scanner.scan() !== ts.SyntaxKind.EndOfFileToken) {
    if (scanner.getToken() === ts.SyntaxKind.CommaToken) return start + scanner.getTokenPos();
  }
  throw new Error('Unable to locate an object property separator.');
}

function removeProperties(source, sourceFile, object, indexes, edits) {
  if (!indexes.length) return;
  const removed = new Set(indexes);
  const properties = object.properties;
  for (const index of indexes) {
    const property = properties[index];
    edits.push({ start: property.getStart(sourceFile), end: property.end });
    if (index < properties.length - 1 || properties.hasTrailingComma) {
      const end = index < properties.length - 1
        ? properties[index + 1].getStart(sourceFile)
        : object.end - 1;
      const comma = commaBetween(source, property.end, end);
      edits.push({ start: comma, end: comma + 1 });
    } else {
      let previous = index - 1;
      while (previous >= 0 && removed.has(previous)) previous -= 1;
      if (previous >= 0) {
        const comma = commaBetween(source, properties[previous].end, properties[previous + 1].getStart(sourceFile));
        edits.push({ start: comma, end: comma + 1 });
      }
    }
  }
}

function resolveStoryImport(storyPath, specifier) {
  if (specifier.startsWith('.')) return path.resolve(path.dirname(storyPath), specifier);
  if (specifier.startsWith('@src/')) return path.resolve('src', specifier.slice(5));
  if (specifier.startsWith('@components/')) return path.resolve('src/components', specifier.slice(12));
  return null;
}

function importsTarget(sourceFile, storyPath, componentDir) {
  if (path.dirname(storyPath) === componentDir) return true;
  return sourceFile.statements.some((statement) => {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) return false;
    const specifier = statement.moduleSpecifier.text;
    const resolved = resolveStoryImport(storyPath, specifier);
    if (!resolved) return false;
    return resolved === componentDir || resolved.startsWith(`${componentDir}${path.sep}`);
  });
}

function cleanStory(source, sourceFile, storyPath, componentDir, key) {
  const bindings = new Map();
  const importedJson = new Map();
  const factories = new Map();
  const exports = new Set();
  const edits = [];
  const seenMaps = new Set();
  const seenStories = new Set();
  const allowedMapReferences = new Set();
  const modifiedBindings = new Set();

  for (const statement of sourceFile.statements) {
    if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)) {
      const moduleName = statement.moduleSpecifier.text;
      const clause = statement.importClause;
      if (/\.json$/i.test(moduleName)) {
        const resolved = resolveStoryImport(storyPath, moduleName);
        if (clause?.name) importedJson.set(clause.name.text, resolved);
        if (clause?.namedBindings && ts.isNamespaceImport(clause.namedBindings)) {
          importedJson.set(clause.namedBindings.name.text, resolved);
        }
      }
      if (/\/buildArgTypes(?:\.[cm]?[jt]s)?$/.test(moduleName)) {
        if (clause?.name) factories.set(clause.name.text, 'buildArgTypes');
        if (clause?.namedBindings && ts.isNamedImports(clause.namedBindings)) {
          for (const item of clause.namedBindings.elements) {
            factories.set(item.name.text, (item.propertyName || item.name).text);
          }
        }
      }
    }
    if (!ts.isVariableStatement(statement)) continue;
    const exported = statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);
    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name)) {
        if (declaration.initializer) bindings.set(declaration.name.text, declaration.initializer);
        if (exported) exports.add(declaration.name.text);
      } else if (ts.isObjectBindingPattern(declaration.name) && declaration.initializer) {
        const initializer = unwrap(declaration.initializer);
        if (!ts.isCallExpression(initializer) || !ts.isIdentifier(initializer.expression) ||
            factories.get(initializer.expression.text) !== 'applyPriorityOrder') continue;
        for (const element of declaration.name.elements) {
          if (!ts.isIdentifier(element.name)) continue;
          const field = propertyName(element.propertyName || element.name);
          const index = field === 'argTypes' ? 0 : field === 'args' ? 1 : -1;
          if (index >= 0 && initializer.arguments[index]) {
            bindings.set(element.name.text, initializer.arguments[index]);
          }
        }
      }
    }
  }

  const unsupported = () => {
    throw new Error(`Cannot safely update dynamic args or argTypes in ${storyPath}; update the story manually before deleting "${key}".`);
  };

  function cleanMap(expression) {
    const node = unwrap(expression);
    if (!node) return unsupported();
    if (ts.isIdentifier(node)) {
      if (importedJson.has(node.text)) {
        const file = importedJson.get(node.text);
        if (file === path.join(componentDir, 'attributes.json') ||
            file === path.join(componentDir, 'default-attributes.json')) return;
        if (!file || !fs.existsSync(file)) return unsupported();
        const imported = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (imported && typeof imported === 'object' && Object.prototype.hasOwnProperty.call(imported, key)) {
          return unsupported();
        }
        return;
      }
      const binding = bindings.get(node.text);
      if (!binding) return unsupported();
      allowedMapReferences.add(node);
      if (seenMaps.has(binding)) return;
      seenMaps.add(binding);
      const previousEditCount = edits.length;
      cleanMap(binding);
      if (edits.length > previousEditCount) modifiedBindings.add(node.text);
      return;
    }
    if (ts.isObjectLiteralExpression(node)) {
      const indexes = [];
      node.properties.forEach((property, index) => {
        if (ts.isSpreadAssignment(property)) {
          cleanMap(property.expression);
          return;
        }
        const name = propertyName(property.name);
        if (name === null) return unsupported();
        if (name === key) indexes.push(index);
      });
      removeProperties(source, sourceFile, node, indexes, edits);
      return;
    }
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const factory = factories.get(node.expression.text);
      if (factory === 'buildArgs' && node.arguments[1]) return cleanMap(node.arguments[1]);
      if (factory === 'buildArgTypes' && node.arguments[0]) return cleanMap(node.arguments[0]);
    }
    return unsupported();
  }

  function cleanStoryObject(expression, fromSpread = false) {
    const node = unwrap(expression);
    if (!node || seenStories.has(node)) return;
    seenStories.add(node);
    if (ts.isIdentifier(node)) {
      const binding = bindings.get(node.text);
      if (binding) cleanStoryObject(binding, fromSpread);
      else if (fromSpread) unsupported();
      return;
    }
    if (!ts.isObjectLiteralExpression(node)) {
      if (fromSpread) unsupported();
      return;
    }
    for (const property of node.properties) {
      if (ts.isSpreadAssignment(property)) {
        cleanStoryObject(property.expression, true);
      } else if (ts.isPropertyAssignment(property) &&
                 ['args', 'argTypes'].includes(propertyName(property.name))) {
        cleanMap(property.initializer);
      } else if (ts.isShorthandPropertyAssignment(property) &&
                 ['args', 'argTypes'].includes(property.name.text)) {
        cleanMap(property.name);
      } else if (['args', 'argTypes'].includes(propertyName(property.name))) {
        unsupported();
      }
    }
  }

  for (const statement of sourceFile.statements) {
    if (ts.isExportAssignment(statement) && !statement.isExportEquals) {
      if (ts.isIdentifier(unwrap(statement.expression))) exports.add(unwrap(statement.expression).text);
      cleanStoryObject(statement.expression);
    } else if (ts.isExportDeclaration(statement) && statement.exportClause &&
               ts.isNamedExports(statement.exportClause) && !statement.moduleSpecifier) {
      for (const item of statement.exportClause.elements) exports.add((item.propertyName || item.name).text);
    }
  }
  for (const name of exports) {
    const binding = bindings.get(name);
    if (binding) cleanStoryObject(binding);
  }
  for (const statement of sourceFile.statements) {
    if (!ts.isExpressionStatement(statement) || !ts.isBinaryExpression(statement.expression) ||
        statement.expression.operatorToken.kind !== ts.SyntaxKind.EqualsToken) continue;
    const { left, right } = statement.expression;
    if (ts.isPropertyAccessExpression(left) && ts.isIdentifier(left.expression) &&
        exports.has(left.expression.text) && ['args', 'argTypes'].includes(left.name.text)) {
      cleanMap(right);
    } else if (ts.isElementAccessExpression(left) && ts.isIdentifier(left.expression) &&
               exports.has(left.expression.text) && ts.isStringLiteral(left.argumentExpression) &&
               ['args', 'argTypes'].includes(left.argumentExpression.text)) {
      cleanMap(right);
    }
  }

  function checkSharedBindings(node) {
    if (ts.isIdentifier(node) && modifiedBindings.has(node.text) &&
        !allowedMapReferences.has(node) &&
        !(ts.isVariableDeclaration(node.parent) && node.parent.name === node) &&
        !(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) &&
        !(ts.isPropertyAssignment(node.parent) && node.parent.name === node)) {
      unsupported();
    }
    ts.forEachChild(node, checkSharedBindings);
  }
  if ([...modifiedBindings].some((name) => exports.has(name))) unsupported();
  checkSharedBindings(sourceFile);

  let output = source;
  edits.sort((a, b) => b.start - a.start);
  for (const edit of edits) output = output.slice(0, edit.start) + output.slice(edit.end);
  return output;
}

export function prepareStoryAttributeCleanup(componentDir, roots, key) {
  const changes = [];
  for (const storyPath of roots.flatMap(storyFiles)) {
    const source = fs.readFileSync(storyPath, 'utf8');
    const kind = /\.tsx$/i.test(storyPath) ? ts.ScriptKind.TSX
      : /\.ts$/i.test(storyPath) ? ts.ScriptKind.TS
        : /\.jsx$/i.test(storyPath) ? ts.ScriptKind.JSX : ts.ScriptKind.JS;
    const sourceFile = ts.createSourceFile(storyPath, source, ts.ScriptTarget.Latest, true, kind);
    if (!importsTarget(sourceFile, storyPath, componentDir)) continue;
    if (sourceFile.parseDiagnostics.length) {
      throw new Error(`Cannot safely update ${storyPath}: ${ts.flattenDiagnosticMessageText(sourceFile.parseDiagnostics[0].messageText, '\n')}`);
    }
    const content = cleanStory(source, sourceFile, storyPath, componentDir, key);
    const result = ts.createSourceFile(storyPath, content, ts.ScriptTarget.Latest, true, kind);
    if (result.parseDiagnostics.length) {
      throw new Error(`Cannot safely update ${storyPath}: ${ts.flattenDiagnosticMessageText(result.parseDiagnostics[0].messageText, '\n')}`);
    }
    if (content !== source) changes.push({ path: storyPath, original: source, content });
  }
  return changes;
}
