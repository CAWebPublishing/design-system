// scripts/divi/php-renderer.js
import fs from 'node:fs';
import path from 'node:path';
import { toSnakeCase } from './utils.js';

function escapePhpSingleQuoted(str) {
  return String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function camelToKebab(str) {
  return str.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

function resolveHtmlTemplatePath(componentDir, componentName, slug) {
  const candidates = [`${slug}.html`, `${componentName}.html`, 'template.html', 'index.html'];
  const found = candidates.find((file) => fs.existsSync(path.join(componentDir, file)));
  return found ? path.join(componentDir, found) : null;
}

function classifyPropEscaper(key, meta = {}, mapped = {}) {
  const lower = key.toLowerCase();
  const type = mapped.settingKey === 'font' || mapped.settingKey === 'background'
    ? 'style'
    : (meta.divi?.type || meta.control?.type || meta.control || 'text');

  if (
    lower.endsWith('url') ||
    lower.endsWith('href') ||
    lower.endsWith('link') ||
    lower === 'image' ||
    lower.endsWith('image') ||
    lower.endsWith('src')
  ) {
    return 'esc_url';
  }
  if (type === 'richtext' || lower === 'content' || lower.endsWith('html') || lower.endsWith('body')) {
    return 'wp_kses_post';
  }
  if (lower.endsWith('color') || lower.endsWith('bgcolor') || lower.endsWith('backgroundcolor')) {
    return 'color';
  }
  if (lower === 'layout' || lower === 'variant' || lower === 'style' || lower === 'size' || lower === 'type') {
    return 'sanitize_html_class';
  }
  return 'esc_html';
}

function buildPropAssignmentsPhp(allKeys, attributes = {}, mappedEntries = []) {
  const mappedByKey = new Map(mappedEntries.map((m) => [m.key, m]));
  const lines = [];

  allKeys.forEach((key) => {
    const varName = `$${toSnakeCase(key)}`;
    const escKey = escapePhpSingleQuoted(key);
    const meta = attributes[key] || {};
    const mapped = mappedByKey.get(key) || {};
    const escaper = classifyPropEscaper(key, meta, mapped);

    if (escaper === 'color') {
      lines.push(`\t\t$raw_${toSnakeCase(key)} = (string) ( $props['${escKey}'] ?? '' );`);
      lines.push(`\t\t${varName} = sanitize_hex_color( $raw_${toSnakeCase(key)} ) ?: esc_attr( $raw_${toSnakeCase(key)} );`);
    } else if (escaper === 'sanitize_html_class') {
      lines.push(`\t\t${varName} = sanitize_html_class( (string) ( $props['${escKey}'] ?? '' ) );`);
    } else {
      lines.push(`\t\t${varName} = (string) ( $props['${escKey}'] ?? '' );`);
    }
  });

  return lines.join('\n');
}

function compileHtmlTemplateToPhp(htmlSource, allKeys, attributes = {}, mappedEntries = []) {
  const mappedByKey = new Map(mappedEntries.map((m) => [m.key, m]));
  const keyLookup = new Map();
  allKeys.forEach((k) => {
    keyLookup.set(k, k);
    keyLookup.set(k.toLowerCase(), k);
    keyLookup.set(toSnakeCase(k), k);
  });

  const resolveKey = (rawToken) => {
    const trimmed = rawToken.trim();
    return keyLookup.get(trimmed) || keyLookup.get(trimmed.toLowerCase()) || trimmed;
  };

  let template = htmlSource.trim();
  const blocks = [];

  const ifBlockRegex = /\{\{#if\s+([A-Za-z0-9_]+)\s*\}\}([\s\S]*?)\{\{\/if\}\}/g;
  let hasMatch = true;
  while (hasMatch) {
    hasMatch = false;
    template = template.replace(ifBlockRegex, (_, rawCondKey, innerHtml) => {
      hasMatch = true;
      const condKey = resolveKey(rawCondKey);
      const condVar = `$${toSnakeCase(condKey)}`;
      const isShowFlag = /^show_?/i.test(condKey);
      const condExpr = isShowFlag
        ? `'on' === ${condVar}`
        : `'' !== ${condVar} && 'off' !== ${condVar}`;

      const blockVar = `$block_${blocks.length + 1}`;
      const renderedInner = renderInterpolatedSegment(innerHtml, resolveKey, attributes, mappedByKey);
      blocks.push(
        `\t\t${blockVar} = '';\n` +
        `\t\tif ( ${condExpr} ) {\n` +
        `\t\t\t${blockVar} = ${renderedInner};\n` +
        `\t\t}`
      );
      return `__PHP_BLOCK_${blocks.length - 1}__`;
    });
  }

  const mainExpr = renderInterpolatedSegment(template, resolveKey, attributes, mappedByKey);
  const setupCode = blocks.length > 0 ? `${blocks.join('\n\n')}\n\n` : '';
  return `${setupCode}\t\t$html = ${mainExpr};`;
}

function renderInterpolatedSegment(segment, resolveKey, attributes, mappedByKey) {
  const tokenRegex = /(\{\{\{[^}]+\}\}\}|\{\{[^}]+\}\}|__PHP_BLOCK_\d+__)/g;
  const parts = segment.split(tokenRegex).filter((p) => p !== '');

  if (parts.length === 0) {
    return "''";
  }

  const exprParts = parts.map((part) => {
    const blockMatch = part.match(/^__PHP_BLOCK_(\d+)__$/);
    if (blockMatch) {
      return `$block_${Number(blockMatch[1]) + 1}`;
    }

    const rawMatch = part.match(/^\{\{\{\s*([A-Za-z0-9_]+)\s*\}\}\}$/);
    if (rawMatch) {
      const key = resolveKey(rawMatch[1]);
      return `wp_kses_post( $${toSnakeCase(key)} )`;
    }

    const escMatch = part.match(/^\{\{\s*([A-Za-z0-9_]+)\s*\}\}$/);
    if (escMatch) {
      const key = resolveKey(escMatch[1]);
      const varName = `$${toSnakeCase(key)}`;
      const escaper = classifyPropEscaper(key, attributes[key] || {}, mappedByKey.get(key) || {});

      if (escaper === 'esc_url') return `esc_url( ${varName} )`;
      if (escaper === 'wp_kses_post') return `wp_kses_post( ${varName} )`;
      if (escaper === 'color' || escaper === 'sanitize_html_class') return varName;
      return `esc_html( ${varName} )`;
    }

    return `'${escapePhpSingleQuoted(part)}'`;
  });

  return exprParts.join(' . ');
}

function findBalancedEnd(source, startIdx, openChar, closeChar) {
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;

  for (let i = startIdx; i < source.length; i++) {
    const ch = source[i];
    const prev = i > 0 ? source[i - 1] : '';

    if (prev === '\\') continue;

    if (!inDouble && !inTemplate && ch === "'") {
      inSingle = !inSingle;
      continue;
    }
    if (!inSingle && !inTemplate && ch === '"') {
      inDouble = !inDouble;
      continue;
    }
    if (!inSingle && !inDouble && ch === '`') {
      inTemplate = !inTemplate;
      continue;
    }

    if (inSingle || inDouble || inTemplate) continue;

    if (ch === openChar) depth++;
    if (ch === closeChar) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function translateJsConditionToPhp(condStr, varPhpMap) {
  const clauses = condStr.split('&&').map((part) => part.trim()).filter(Boolean);
  const phpClauses = clauses.map((clause) => {
    const eqMatch = clause.match(/^(?:(['"])(.*?)\1\s*===?\s*([A-Za-z_$][\w$]*)|([A-Za-z_$][\w$]*)\s*===?\s*(['"])(.*?)\5)$/);
    if (eqMatch) {
      const lit = eqMatch[2] ?? eqMatch[6] ?? '';
      const ident = eqMatch[3] ?? eqMatch[4];
      const phpVar = varPhpMap.get(ident) || `$${toSnakeCase(ident)}`;
      return `'${escapePhpSingleQuoted(lit)}' === ${phpVar}`;
    }

    const neqMatch = clause.match(/^(?:(['"])(.*?)\1\s*!==?\s*([A-Za-z_$][\w$]*)|([A-Za-z_$][\w$]*)\s*!==?\s*(['"])(.*?)\5)$/);
    if (neqMatch) {
      const lit = neqMatch[2] ?? neqMatch[6] ?? '';
      const ident = neqMatch[3] ?? eqMatch[4];
      const phpVar = varPhpMap.get(ident) || `$${toSnakeCase(ident)}`;
      return `'${escapePhpSingleQuoted(lit)}' !== ${phpVar}`;
    }

    const negMatch = clause.match(/^!\s*([A-Za-z_$][\w$]*)$/);
    if (negMatch) {
      const ident = negMatch[1];
      const phpVar = varPhpMap.get(ident) || `$${toSnakeCase(ident)}`;
      return `empty( ${phpVar} ) || 'off' === ${phpVar}`;
    }

    const identMatch = clause.match(/^([A-Za-z_$][\w$]*)$/);
    if (identMatch) {
      const ident = identMatch[1];
      const phpVar = varPhpMap.get(ident) || `$${toSnakeCase(ident)}`;
      return `'' !== ${phpVar}`;
    }

    return 'false';
  });

  return phpClauses.join(' && ');
}

function translateJsExprToPhp(expr, varPhpMap, propKeysSet, attributes, mappedByKey, indent = '\t\t') {
  const trimmed = expr.trim();
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined' || trimmed === 'false') {
    return "''";
  }

  const strMatch = trimmed.match(/^(['"])([\s\S]*)\1$/);
  if (strMatch) {
    return `'${escapePhpSingleQuoted(strMatch[2])}'`;
  }

  if (trimmed.startsWith('`') && trimmed.endsWith('`')) {
    const inner = trimmed.slice(1, -1);
    const parts = inner.split(/(\$\{[^}]+\})/g).filter((p) => p !== '');
    if (parts.length === 0) return "''";
    return parts
      .map((part) => {
        const interp = part.match(/^\$\{\s*([A-Za-z_$][\w$]*)\s*\}$/);
        if (interp) {
          const ident = interp[1];
          return varPhpMap.get(ident) || `$${toSnakeCase(ident)}`;
        }
        return `'${escapePhpSingleQuoted(part)}'`;
      })
      .join(' . ');
  }

  if (/^[A-Za-z_$][\w$]*$/.test(trimmed)) {
    const phpVar = varPhpMap.get(trimmed) || `$${toSnakeCase(trimmed)}`;
    if (propKeysSet.has(trimmed)) {
      const escaper = classifyPropEscaper(trimmed, attributes[trimmed] || {}, mappedByKey.get(trimmed) || {});
      if (escaper === 'esc_url') return `esc_url( ${phpVar} )`;
      if (escaper === 'wp_kses_post') return `wp_kses_post( ${phpVar} )`;
      if (escaper === 'color' || escaper === 'sanitize_html_class') return phpVar;
      return `esc_html( ${phpVar} )`;
    }
    return phpVar;
  }

  const createElMatch = trimmed.match(
    /^React\.createElement\(\s*([A-Za-z_$][\w$]*|['"][a-zA-Z0-9]+['"])\s*,\s*([^,]+?)\s*,\s*([\s\S]+?)\s*\)$/
  );
  if (createElMatch) {
    const rawTag = createElMatch[1].trim();
    const rawChild = createElMatch[3].trim();
    const tagPhp = /^['"]/.test(rawTag)
      ? `'${escapePhpSingleQuoted(rawTag.slice(1, -1))}'`
      : `tag_escape( ${varPhpMap.get(rawTag) || `$${toSnakeCase(rawTag)}`} ?: 'h4' )`;
    const childPhp = translateJsExprToPhp(rawChild, varPhpMap, propKeysSet, attributes, mappedByKey, indent);
    return `'<' . ${tagPhp} . '>' . ${childPhp} . '</' . ${tagPhp} . '>'`;
  }

  if (trimmed.startsWith('<')) {
    return compileJsxMarkupToPhpExpr(trimmed, varPhpMap, propKeysSet, attributes, mappedByKey);
  }

  return "''";
}

function compileJsxMarkupToPhpExpr(jsxMarkup, varPhpMap, propKeysSet, attributes, mappedByKey) {
  let code = jsxMarkup.trim();

  code = code.replace(/\{\/\*[\s\S]*?\*\/\}/g, '');

  const placeholders = [];
  const addPlaceholder = (phpExpr) => {
    const token = `__JSX_PHP_EXPR_${placeholders.length}__`;
    placeholders.push(phpExpr);
    return token;
  };

  code = code.replace(/\bstyle=\{\{\s*([\s\S]*?)\s*\}\}/g, (_, styleBody) => {
    const entries = styleBody.split(',').map((s) => s.trim()).filter(Boolean);
    const styleParts = [];

    entries.forEach((entry) => {
      const colonIdx = entry.indexOf(':');
      if (colonIdx === -1) return;
      const cssProp = camelToKebab(entry.slice(0, colonIdx).trim());
      const valIdent = entry.slice(colonIdx + 1).trim();
      const phpVal = varPhpMap.get(valIdent) || `$${toSnakeCase(valIdent)}`;
      styleParts.push(`( '' !== ${phpVal} ? '${escapePhpSingleQuoted(cssProp)}: ' . esc_attr( ${phpVal} ) . ';' : '' )`);
    });

    if (styleParts.length === 0) return '';
    const combinedStyle = styleParts.join(' . ');
    return addPlaceholder(`( '' !== ( ${combinedStyle} ) ? ' style="' . ( ${combinedStyle} ) . '"' : '' )`);
  });

  code = code.replace(
    /<([a-zA-Z0-9-]+)([^>]*)\s+dangerouslySetInnerHTML=\{\{\s*__html:\s*([A-Za-z_$][\w$]*)\s*\}\}\s*(?:\/>|>\s*<\/\1>)/g,
    (_, tag, attrsStr, propIdent) => {
      const phpVar = varPhpMap.get(propIdent) || `$${toSnakeCase(propIdent)}`;
      const token = addPlaceholder(`wp_kses_post( ${phpVar} )`);
      return `<${tag}${attrsStr}>${token}</${tag}>`;
    }
  );

  let result = '';
  let idx = 0;
  while (idx < code.length) {
    const attrEqBrace = code.slice(idx).match(/^\b(className|[a-zA-Z_:][-a-zA-Z0-9_:.]*)=\{/);
    if (attrEqBrace) {
      const rawAttr = attrEqBrace[1];
      const htmlAttr = rawAttr === 'className' ? 'class' : rawAttr;
      const braceStart = idx + attrEqBrace[0].length - 1;
      const braceEnd = findBalancedEnd(code, braceStart, '{', '}');
      if (braceEnd !== -1) {
        const innerExpr = code.slice(braceStart + 1, braceEnd);
        const phpExpr = translateJsExprToPhp(innerExpr, varPhpMap, propKeysSet, attributes, mappedByKey);
        result += `${htmlAttr}="${addPlaceholder(phpExpr)}"`;
        idx = braceEnd + 1;
        continue;
      }
    }

    if (code[idx] === '{') {
      const braceEnd = findBalancedEnd(code, idx, '{', '}');
      if (braceEnd !== -1) {
        const innerExpr = code.slice(idx + 1, braceEnd);
        const phpExpr = translateJsExprToPhp(innerExpr, varPhpMap, propKeysSet, attributes, mappedByKey);
        result += addPlaceholder(phpExpr);
        idx = braceEnd + 1;
        continue;
      }
    }

    result += code[idx];
    idx++;
  }

  result = result.replace(/\bclassName=/g, 'class=');

  const tokenSplitRegex = /(__JSX_PHP_EXPR_\d+__)/g;
  const segments = result.split(tokenSplitRegex).filter((s) => s !== '');
  if (segments.length === 0) return "''";

  return segments
    .map((seg) => {
      const m = seg.match(/^__JSX_PHP_EXPR_(\d+)__$/);
      if (m) {
        return placeholders[Number(m[1])];
      }
      return `'${escapePhpSingleQuoted(seg)}'`;
    })
    .join(' . ');
}

function findComponentBodyOpen(jsxSource) {
  const fnMatch = jsxSource.match(/\bfunction\s+[A-Za-z_$][\w$]*\s*\(/);
  if (fnMatch && fnMatch.index !== undefined) {
    const parenStart = fnMatch.index + fnMatch[0].length - 1;
    const parenEnd = findBalancedEnd(jsxSource, parenStart, '(', ')');
    if (parenEnd !== -1) {
      const bodyOpen = jsxSource.indexOf('{', parenEnd + 1);
      if (bodyOpen !== -1) return bodyOpen;
    }
  }

  const arrowMatch = jsxSource.match(/\b(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*=\s*(?:async\s*)?\(/);
  if (arrowMatch && arrowMatch.index !== undefined) {
    const parenStart = arrowMatch.index + arrowMatch[0].length - 1;
    const parenEnd = findBalancedEnd(jsxSource, parenStart, '(', ')');
    if (parenEnd !== -1) {
      const arrowIdx = jsxSource.indexOf('=>', parenEnd + 1);
      if (arrowIdx !== -1) {
        const bodyOpen = jsxSource.indexOf('{', arrowIdx + 2);
        if (bodyOpen !== -1) return bodyOpen;
      }
    }
  }

  const defaultArrowMatch = jsxSource.match(/\bexport\s+default\s+(?:async\s*)?\(/);
  if (defaultArrowMatch && defaultArrowMatch.index !== undefined) {
    const parenStart = defaultArrowMatch.index + defaultArrowMatch[0].length - 1;
    const parenEnd = findBalancedEnd(jsxSource, parenStart, '(', ')');
    if (parenEnd !== -1) {
      const arrowIdx = jsxSource.indexOf('=>', parenEnd + 1);
      if (arrowIdx !== -1) {
        const bodyOpen = jsxSource.indexOf('{', arrowIdx + 2);
        if (bodyOpen !== -1) return bodyOpen;
      }
    }
  }

  return -1;
}

// Split a top-level ternary expression `cond ? truthy : falsy` safely across JSX tags and attributes
function splitTopLevelTernary(rhs) {
  let qIdx = -1;
  let colonIdx = -1;
  let pDepth = 0;
  let bDepth = 0;
  let tagDepth = 0;
  let inTag = false;
  let sQ = false;
  let dQ = false;
  let tQ = false;

  for (let i = 0; i < rhs.length; i++) {
    const ch = rhs[i];
    const prev = i > 0 ? rhs[i - 1] : '';
    if (prev !== '\\') {
      if (!dQ && !tQ && ch === "'") sQ = !sQ;
      else if (!sQ && !tQ && ch === '"') dQ = !dQ;
      else if (!sQ && !dQ && ch === '`') tQ = !tQ;
    }
    if (sQ || dQ || tQ) continue;

    if (ch === '(') {
      pDepth++;
      continue;
    }
    if (ch === ')') {
      pDepth--;
      continue;
    }
    if (ch === '{') {
      bDepth++;
      continue;
    }
    if (ch === '}') {
      bDepth--;
      continue;
    }

    if (bDepth === 0) {
      if (ch === '<') {
        const next = rhs[i + 1] || '';
        if (next === '/') {
          inTag = true;
          tagDepth = Math.max(0, tagDepth - 1);
          continue;
        }
        if (/[a-zA-Z]/.test(next)) {
          inTag = true;
          tagDepth++;
          continue;
        }
      }
      if (ch === '>' && inTag) {
        if (prev === '/') {
          tagDepth = Math.max(0, tagDepth - 1);
        }
        inTag = false;
        continue;
      }
    }

    if (ch === '?' && pDepth === 0 && bDepth === 0 && !inTag && qIdx === -1) {
      qIdx = i;
    } else if (ch === ':' && qIdx !== -1 && pDepth === 0 && bDepth === 0 && tagDepth === 0 && !inTag) {
      colonIdx = i;
      break;
    }
  }

  if (qIdx === -1 || colonIdx === -1) return null;
  return {
    condPart: rhs.slice(0, qIdx).trim(),
    truthyPart: rhs.slice(qIdx + 1, colonIdx).trim(),
    falsyPart: rhs.slice(colonIdx + 1).trim(),
  };
}

function compileJsxComponentToPhp(jsxSource, allKeys, attributes = {}, mappedEntries = []) {
  const mappedByKey = new Map(mappedEntries.map((m) => [m.key, m]));
  const propKeysSet = new Set(allKeys);
  const varPhpMap = new Map();
  allKeys.forEach((k) => {
    varPhpMap.set(k, `$${toSnakeCase(k)}`);
  });

  const fnOpenIdx = findComponentBodyOpen(jsxSource);
  if (fnOpenIdx === -1) return null;
  const fnCloseIdx = findBalancedEnd(jsxSource, fnOpenIdx, '{', '}');
  if (fnCloseIdx === -1) return null;

  let body = jsxSource.slice(fnOpenIdx + 1, fnCloseIdx);
  body = body.replace(/^\s*\/\/.*$/gm, '');

  const returnIdx = body.lastIndexOf('return');
  if (returnIdx === -1) return null;
  const retParenStart = body.indexOf('(', returnIdx);
  if (retParenStart === -1) return null;
  const retParenEnd = findBalancedEnd(body, retParenStart, '(', ')');
  if (retParenEnd === -1) return null;

  const setupCode = body.slice(0, returnIdx).trim();
  const returnJsx = body.slice(retParenStart + 1, retParenEnd).trim();

  const phpStatements = [];
  let cursor = 0;

  while (cursor < setupCode.length) {
    while (cursor < setupCode.length && /\s|;/.test(setupCode[cursor])) {
      cursor++;
    }
    if (cursor >= setupCode.length) break;

    const rest = setupCode.slice(cursor);

    const switchMatch = rest.match(/^switch\s*\(\s*([A-Za-z_$][\w$]*)\s*\)\s*\{/);
    if (switchMatch) {
      const switchIdent = switchMatch[1];
      const switchPhpVar = varPhpMap.get(switchIdent) || `$${toSnakeCase(switchIdent)}`;
      const blockStart = cursor + switchMatch[0].length - 1;
      const blockEnd = findBalancedEnd(setupCode, blockStart, '{', '}');
      if (blockEnd !== -1) {
        const switchBody = setupCode.slice(blockStart + 1, blockEnd);
        const caseLines = [];
        const caseRegex = /case\s+(['"])(.*?)\1\s*:([\s\S]*?)(?=\bcase\b|\bdefault\b|$)/g;
        let cm;
        while ((cm = caseRegex.exec(switchBody)) !== null) {
          const caseVal = escapePhpSingleQuoted(cm[2]);
          const caseStmts = cm[3]
            .replace(/\bbreak\s*;/g, '')
            .trim()
            .split(';')
            .map((s) => s.trim())
            .filter(Boolean);
          const translatedCaseStmts = caseStmts.map((stmt) => {
            const assign = stmt.match(/^([A-Za-z_$][\w$]*)\s*=\s*([\s\S]+)$/);
            if (assign) {
              const targetVar = varPhpMap.get(assign[1]) || `$${toSnakeCase(assign[1])}`;
              const valPhp = translateJsExprToPhp(assign[2], varPhpMap, propKeysSet, attributes, mappedByKey);
              return `\t\t\t\t${targetVar} = ${valPhp};`;
            }
            return '';
          }).filter(Boolean);

          caseLines.push(`\t\t\tcase '${caseVal}':\n${translatedCaseStmts.join('\n')}\n\t\t\t\tbreak;`);
        }

        const defaultMatch = switchBody.match(/default\s*:([\s\S]*)$/);
        if (defaultMatch) {
          const defStmts = defaultMatch[1]
            .replace(/\bbreak\s*;/g, '')
            .trim()
            .split(';')
            .map((s) => s.trim())
            .filter(Boolean)
            .map((stmt) => {
              const assign = stmt.match(/^([A-Za-z_$][\w$]*)\s*=\s*([\s\S]+)$/);
              if (assign) {
                const targetVar = varPhpMap.get(assign[1]) || `$${toSnakeCase(assign[1])}`;
                const valPhp = translateJsExprToPhp(assign[2], varPhpMap, propKeysSet, attributes, mappedByKey);
                return `\t\t\t\t${targetVar} = ${valPhp};`;
              }
              return '';
            })
            .filter(Boolean);
          if (defStmts.length > 0) {
            caseLines.push(`\t\t\tdefault:\n${defStmts.join('\n')}\n\t\t\t\tbreak;`);
          }
        }

        phpStatements.push(`\t\tswitch ( ${switchPhpVar} ) {\n${caseLines.join('\n')}\n\t\t}`);
        cursor = blockEnd + 1;
        continue;
      }
    }

    const declMatch = rest.match(/^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*/);
    if (declMatch) {
      const varIdent = declMatch[1];
      const phpVarName = `$${toSnakeCase(varIdent)}`;
      varPhpMap.set(varIdent, phpVarName);

      let scanIdx = cursor + declMatch[0].length;
      let parenDepth = 0;
      let braceDepth = 0;
      let inSingle = false;
      let inDouble = false;
      let inTemplate = false;
      while (scanIdx < setupCode.length) {
        const ch = setupCode[scanIdx];
        const prev = scanIdx > 0 ? setupCode[scanIdx - 1] : '';
        if (prev !== '\\') {
          if (!inDouble && !inTemplate && ch === "'") inSingle = !inSingle;
          else if (!inSingle && !inTemplate && ch === '"') inDouble = !inDouble;
          else if (!inSingle && !inDouble && ch === '`') inTemplate = !inTemplate;
        }
        if (!inSingle && !inDouble && !inTemplate) {
          if (ch === '(') parenDepth++;
          else if (ch === ')') parenDepth--;
          else if (ch === '{') braceDepth++;
          else if (ch === '}') braceDepth--;
          else if (ch === ';' && parenDepth === 0 && braceDepth === 0) break;
        }
        scanIdx++;
      }

      const rhs = setupCode.slice(cursor + declMatch[0].length, scanIdx).trim();
      const ternary = splitTopLevelTernary(rhs);

      if (ternary) {
        const phpCond = translateJsConditionToPhp(ternary.condPart, varPhpMap);
        const phpTruthy = translateJsExprToPhp(ternary.truthyPart, varPhpMap, propKeysSet, attributes, mappedByKey);
        const phpFalsy = translateJsExprToPhp(ternary.falsyPart, varPhpMap, propKeysSet, attributes, mappedByKey);

        phpStatements.push(
          `\t\t${phpVarName} = ${phpFalsy};\n` +
          `\t\tif ( ${phpCond} ) {\n` +
          `\t\t\t${phpVarName} = ${phpTruthy};\n` +
          `\t\t}`
        );
      } else {
        const phpRhs = translateJsExprToPhp(rhs, varPhpMap, propKeysSet, attributes, mappedByKey);
        phpStatements.push(`\t\t${phpVarName} = ${phpRhs};`);
      }

      cursor = scanIdx + 1;
      continue;
    }

    const nextSemi = setupCode.indexOf(';', cursor);
    if (nextSemi === -1) break;
    cursor = nextSemi + 1;
  }

  const finalHtmlExpr = compileJsxMarkupToPhpExpr(
    returnJsx,
    varPhpMap,
    propKeysSet,
    attributes,
    mappedByKey
  );

  const setupOutput = phpStatements.length > 0 ? `${phpStatements.join('\n\n')}\n\n` : '';
  return `${setupOutput}\t\t$html = ${finalHtmlExpr};`;
}

export function buildRenderCallbackPhp({
  phpNamespace,
  pascalModuleName,
  componentDir,
  componentName,
  slug,
  jsxFile,
  allKeys,
  attributes = {},
  mappedEntries = [],
  decoratedElements = [],
}) {
  const propAssignments = buildPropAssignmentsPhp(allKeys, attributes, mappedEntries);

  const styleElementNames = [
    'module',
    ...decoratedElements.filter((el) => el !== 'module'),
  ];

  const styleComponentsArrayItems = styleElementNames
    .map(
      (el) =>
        `\t\t\t\t$elements->style_components(\n\t\t\t\t\t[\n\t\t\t\t\t\t'attrName' => '${escapePhpSingleQuoted(el)}',\n\t\t\t\t\t]\n\t\t\t\t),`
    )
    .join('\n');

  let markupPhp = null;

  if (jsxFile) {
    const jsxPath = path.join(componentDir, jsxFile);
    if (fs.existsSync(jsxPath)) {
      const jsxSource = fs.readFileSync(jsxPath, 'utf8');
      markupPhp = compileJsxComponentToPhp(jsxSource, allKeys, attributes, mappedEntries);
    }
  }

  if (!markupPhp) {
    const htmlPath = resolveHtmlTemplatePath(componentDir, componentName, slug);
    if (htmlPath) {
      const htmlSource = fs.readFileSync(htmlPath, 'utf8');
      if (/\{\{/.test(htmlSource)) {
        markupPhp = compileHtmlTemplateToPhp(htmlSource, allKeys, attributes, mappedEntries);
      }
    }
  }

  if (!markupPhp) {
    markupPhp = `\t\t// Render your component markup using $props here.\n\t\t$html = '';`;
  }

  return [
    '<?php',
    '// Auto-generated by scripts/storybook-to-divi.js — safe to overwrite',
    `namespace ${phpNamespace}\\Modules\\${pascalModuleName}\\ModuleTrait;`,
    '',
    "if ( ! defined( 'ABSPATH' ) ) {",
    "\tdie( 'Direct access forbidden.' );",
    '}',
    '',
    'use ET\\Builder\\FrontEnd\\BlockParser\\BlockParserStore;',
    'use ET\\Builder\\Packages\\Module\\Layout\\Components\\ModuleElements\\ModuleElements;',
    'use ET\\Builder\\Packages\\Module\\Module;',
    '',
    'trait RenderCallbackTrait {',
    '',
    '\t/**',
    `\t * Render callback for ${pascalModuleName} module.`,
    '\t *',
    '\t * @since ??',
    '\t *',
    '\t * @param array          $attrs    Block attributes that are being rendered.',
    '\t * @param string         $content  Block content.',
    '\t * @param \\WP_Block      $block    Parsed block object.',
    '\t * @param ModuleElements $elements Module elements instance.',
    '\t *',
    '\t * @return string',
    '\t */',
    '\tpublic static function render_callback( array $attrs, string $content, \\WP_Block $block, ModuleElements $elements ): string {',
    '\t\t$props  = self::extract_props( $attrs );',
    "\t\t$parent = BlockParserStore::get_parent( $block->parsed_block['id'], $block->parsed_block['storeInstance'] );",
    '',
    ...(propAssignments ? [propAssignments, ''] : []),
    markupPhp,
    '',
    '\t\t$children = [',
    styleComponentsArrayItems,
    '\t\t\t$html,',
    '\t\t];',
    '',
    '\t\treturn Module::render(',
    '\t\t\t[',
    "\t\t\t\t'orderIndex'          => $block->parsed_block['orderIndex'],",
    "\t\t\t\t'storeInstance'       => $block->parsed_block['storeInstance'],",
    "\t\t\t\t'id'                  => $block->parsed_block['id'],",
    "\t\t\t\t'name'                => $block->block_type->name,",
    "\t\t\t\t'moduleCategory'      => $block->block_type->category,",
    "\t\t\t\t'attrs'               => $attrs,",
    "\t\t\t\t'elements'            => $elements,",
    "\t\t\t\t'classnamesFunction'  => [ self::class, 'module_classnames' ],",
    "\t\t\t\t'stylesComponent'     => [ self::class, 'module_styles' ],",
    "\t\t\t\t'scriptDataComponent' => [ self::class, 'module_script_data' ],",
    "\t\t\t\t'parentAttrs'         => $parent->attrs ?? [],",
    "\t\t\t\t'parentId'            => $parent->id ?? '',",
    "\t\t\t\t'parentName'          => $parent->blockName ?? '',",
    "\t\t\t\t'children'            => implode( '', $children ),",
    '\t\t\t]',
    '\t\t);',
    '\t}',
    '}',
    '',
  ].join('\n');
}
