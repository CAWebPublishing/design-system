// scripts/divi/jsx-helpers.js
import fs from 'node:fs';
import path from 'node:path';

export function resolveJsxEntry(componentDir, componentName, slug) {
  const candidates = [`${slug}.jsx`, `${componentName}.jsx`, 'index.jsx'];
  const found = candidates.find((file) => fs.existsSync(path.join(componentDir, file)));
  return found || `${slug}.jsx`;
}

export function buildComponentImportStatement(sourceJsxPath, pascalModuleName, jsxFile) {
  if (!fs.existsSync(sourceJsxPath)) {
    return `import ${pascalModuleName} from './${jsxFile}';`;
  }

  const rawCode = fs.readFileSync(sourceJsxPath, 'utf8');
  const code = rawCode
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  // Prefer default export if present
  if (/\bexport\s+default\b/.test(code)) {
    return `import ${pascalModuleName} from './${jsxFile}';`;
  }

  // Collect named exports
  const namedExports = new Set();

  const declRegex = /\bexport\s+(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z_$][\w$]*)/g;
  let match;
  while ((match = declRegex.exec(code)) !== null) {
    namedExports.add(match[1]);
  }

  const listRegex = /\bexport\s*\{([^}]+)\}/g;
  while ((match = listRegex.exec(code)) !== null) {
    match[1].split(',').forEach((specifier) => {
      const parts = specifier.trim().split(/\s+as\s+/);
      const exportedName = (parts[1] || parts[0] || '').trim();
      if (exportedName && exportedName !== 'default') {
        namedExports.add(exportedName);
      }
    });
  }

  if (namedExports.has('default')) {
    return `import ${pascalModuleName} from './${jsxFile}';`;
  }

  if (namedExports.has(pascalModuleName)) {
    return `import { ${pascalModuleName} } from './${jsxFile}';`;
  }

  if (namedExports.size > 0) {
    const firstExport = Array.from(namedExports)[0];
    return `import { ${firstExport} as ${pascalModuleName} } from './${jsxFile}';`;
  }

  return `import ${pascalModuleName} from './${jsxFile}';`;
}

export function normalizeClassnameRules(rawRules, fallbackAttrPath = 'module?.advanced?.classnames') {
  if (!rawRules) return [];
  const items = Array.isArray(rawRules) ? rawRules : [rawRules];

  return items
    .map((rule) => {
      if (typeof rule === 'string') {
        const trimmed = rule.trim();
        if (!trimmed) return null;
        return {
          attrPath: fallbackAttrPath,
          isStatic: !trimmed.includes('{{value}}'),
          template: trimmed,
          when: null,
          notWhen: null,
          map: null,
        };
      }

      if (rule && typeof rule === 'object') {
        const rawClass = typeof rule.class === 'string'
          ? rule.class
          : typeof rule.template === 'string'
          ? rule.template
          : typeof rule.prefix === 'string'
          ? `${rule.prefix}{{value}}`
          : null;

        const attrPath = (rule.attr || fallbackAttrPath || '').trim();
        const hasConditionOrValue = ('when' in rule) || ('eq' in rule) || ('notWhen' in rule) || ('neq' in rule) || Boolean(rule.map) || (rawClass && rawClass.includes('{{value}}'));

        // Allow unconditional static class rules like { "class": "card" } without requiring an `attr`
        if (!hasConditionOrValue && rawClass) {
          return {
            attrPath: '',
            isStatic: true,
            template: rawClass,
            when: null,
            notWhen: null,
            map: null,
          };
        }

        if (!attrPath) return null;

        const template = rawClass || '{{value}}';

        return {
          attrPath,
          isStatic: false,
          template,
          when: 'when' in rule ? rule.when : ('eq' in rule ? rule.eq : null),
          notWhen: 'notWhen' in rule ? rule.notWhen : ('neq' in rule ? rule.neq : null),
          map: rule.map && typeof rule.map === 'object' ? rule.map : null,
        };
      }

      return null;
    })
    .filter(Boolean);
}

function buildJsTemplateLiteral(template, varName) {
  if (!template.includes('{{value}}')) {
    return JSON.stringify(template);
  }
  const parts = template.split('{{value}}');
  const escapedParts = parts.map((p) => p.replace(/`/g, '\\`').replace(/\$\{/g, '\\${'));
  return `\`${escapedParts.join(`\${${varName}}`)}\``;
}

function buildReadableVarName(attrPath, usedNames) {
  const segments = attrPath
    .split('.')
    .map((seg) => seg.trim())
    .filter(Boolean);
  const meaningful = segments.filter((seg) => seg !== 'innerContent' && seg !== 'advanced' && seg !== 'decoration');
  const baseParts = meaningful.length > 0 ? meaningful : segments;
  const rawName = baseParts
    .map((part, idx) => (idx === 0 ? part : part.charAt(0).toUpperCase() + part.slice(1)))
    .join('')
    .replace(/[^a-zA-Z0-9_$]/g, '') || 'classAttrVal';

  const reserved = new Set(['classnamesInstance', 'attrs']);
  let candidate = reserved.has(rawName) ? `${rawName}Val` : rawName;
  let counter = 2;
  while (usedNames.has(candidate)) {
    candidate = `${rawName}${counter}`;
    counter += 1;
  }
  usedNames.add(candidate);
  return candidate;
}

function getDynamicVarMap(dynamicRules, prefix = '') {
  const varMap = new Map();
  const usedNames = new Set();

  dynamicRules.forEach((rule) => {
    const normalizedPath = rule.attrPath
      .split('.')
      .map((seg) => seg.trim())
      .filter(Boolean)
      .join('.');
    if (!varMap.has(normalizedPath)) {
      const baseName = buildReadableVarName(normalizedPath, usedNames);
      varMap.set(normalizedPath, `${prefix}${baseName}`);
    }
  });

  return varMap;
}

export function buildModuleClassnamesJs(classnameRules = []) {
  const normalizedRules = normalizeClassnameRules(classnameRules);
  const dynamicRules = normalizedRules.filter((rule) => !rule.isStatic);
  const usesGetAttrByMode = dynamicRules.length > 0;
  const varMap = getDynamicVarMap(dynamicRules);
  const declaredPaths = new Set();

  const lines = [
    '// Auto-generated by scripts/storybook-to-divi.js — safe to overwrite',
    "import { textOptionsClassnames } from '@divi/module';",
    ...(usesGetAttrByMode ? ["import { getAttrByMode } from '@divi/module-utils';"] : []),
    '',
    'export const moduleClassnames = ({',
    '  classnamesInstance,',
    '  attrs,',
    '}) => {',
    '  // Text Options.',
    '  classnamesInstance.add(textOptionsClassnames(attrs?.module?.advanced?.text));',
  ];

  // Group contiguous rules sharing the same attrPath into a single if / else if chain
  const groupedBlocks = [];
  normalizedRules.forEach((rule) => {
    if (rule.isStatic) {
      groupedBlocks.push({ type: 'static', rule });
      return;
    }

    const normalizedPath = rule.attrPath
      .split('.')
      .map((seg) => seg.trim())
      .filter(Boolean)
      .join('.');

    const lastBlock = groupedBlocks[groupedBlocks.length - 1];
    if (lastBlock && lastBlock.type === 'dynamic' && lastBlock.normalizedPath === normalizedPath) {
      lastBlock.rules.push(rule);
    } else {
      groupedBlocks.push({
        type: 'dynamic',
        normalizedPath,
        rules: [rule],
      });
    }
  });

  let mapCounter = 0;

  groupedBlocks.forEach((block) => {
    if (block.type === 'static') {
      lines.push('');
      lines.push(`  classnamesInstance.add(${JSON.stringify(block.rule.template)});`);
      return;
    }

    const { normalizedPath, rules } = block;
    const varName = varMap.get(normalizedPath);
    const optionalChain = normalizedPath.split('.').join('?.');

    lines.push('');
    if (!declaredPaths.has(normalizedPath)) {
      declaredPaths.add(normalizedPath);
      lines.push(`  const ${varName} = getAttrByMode(attrs?.${optionalChain});`);
    }

    rules.forEach((rule, idx) => {
      const keyword = idx === 0 ? 'if' : 'else if';

      if (rule.map) {
        mapCounter += 1;
        const mapVarName = `classMap${mapCounter}`;
        lines.push(`  const ${mapVarName} = ${JSON.stringify(rule.map)};`);
        lines.push(`  ${keyword} (${varName} && ${mapVarName}[${varName}]) {`);
        lines.push(`    classnamesInstance.add(${mapVarName}[${varName}]);`);
        lines.push('  }');
        return;
      }

      const expr = buildJsTemplateLiteral(rule.template, varName);

      if (rule.when !== null && rule.when !== undefined) {
        lines.push(`  ${keyword} (${varName} === ${JSON.stringify(rule.when)}) {`);
        lines.push(`    classnamesInstance.add(${expr});`);
        lines.push('  }');
      } else if (rule.notWhen !== null && rule.notWhen !== undefined) {
        lines.push(`  ${keyword} (${varName} && ${varName} !== ${JSON.stringify(rule.notWhen)}) {`);
        lines.push(`    classnamesInstance.add(${expr});`);
        lines.push('  }');
      } else {
        lines.push(`  ${keyword} (${varName}) {`);
        lines.push(`    classnamesInstance.add(${expr});`);
        lines.push('  }');
      }
    });
  });

  lines.push('};');
  lines.push('');

  return lines.join('\n');
}

export function buildPhpClassnameSnippets(classnameRules = []) {
  const normalizedRules = normalizeClassnameRules(classnameRules);
  if (normalizedRules.length === 0) {
    return '';
  }

  const dynamicRules = normalizedRules.filter((rule) => !rule.isStatic);
  const varMap = getDynamicVarMap(dynamicRules, '$');
  const declaredPaths = new Set();

  const groupedBlocks = [];
  normalizedRules.forEach((rule) => {
    if (rule.isStatic) {
      groupedBlocks.push({ type: 'static', rule });
      return;
    }

    const normalizedPath = rule.attrPath
      .split('.')
      .map((seg) => seg.trim())
      .filter(Boolean)
      .join('.');

    const lastBlock = groupedBlocks[groupedBlocks.length - 1];
    if (lastBlock && lastBlock.type === 'dynamic' && lastBlock.normalizedPath === normalizedPath) {
      lastBlock.rules.push(rule);
    } else {
      groupedBlocks.push({
        type: 'dynamic',
        normalizedPath,
        rules: [rule],
      });
    }
  });

  const blocks = [];
  let mapCounter = 0;

  groupedBlocks.forEach((block) => {
    if (block.type === 'static') {
      blocks.push(`		$classnames_instance->add( '${block.rule.template.replace(/'/g, "\\'")}', true );`);
      return;
    }

    const { normalizedPath, rules } = block;
    const varName = varMap.get(normalizedPath);
    const segments = normalizedPath.split('.');
    const phpAccess = `$attrs${segments.map((seg) => `['${seg}']`).join('')}['desktop']['value'] ?? ''`;

    const lines = [];
    if (!declaredPaths.has(normalizedPath)) {
      declaredPaths.add(normalizedPath);
      lines.push(`		${varName} = ${phpAccess};`);
    }

    rules.forEach((rule, idx) => {
      const keyword = idx === 0 ? 'if' : '} elseif';

      if (rule.map) {
        mapCounter += 1;
        const mapVar = `$class_map_${mapCounter}`;
        const entries = Object.entries(rule.map)
          .map(([k, v]) => `'${k.replace(/'/g, "\\'")}' => '${String(v).replace(/'/g, "\\'")}'`)
          .join(', ');
        lines.push(`		${mapVar} = [ ${entries} ];`);
        lines.push(`		${keyword} ( '' !== ${varName} && isset( ${mapVar}[ ${varName} ] ) ) {`);
        lines.push(`			$classnames_instance->add( ${mapVar}[ ${varName} ], true );`);
        if (idx === rules.length - 1) lines.push('		}');
        return;
      }

      let phpClassExpr;
      if (rule.template.includes('{{value}}')) {
        const [prefix, suffix = ''] = rule.template.split('{{value}}');
        const parts = [];
        if (prefix) parts.push(`'${prefix.replace(/'/g, "\\'")}'`);
        parts.push(`sanitize_html_class( (string) ${varName} )`);
        if (suffix) parts.push(`'${suffix.replace(/'/g, "\\'")}'`);
        phpClassExpr = parts.join(' . ');
      } else {
        phpClassExpr = `'${rule.template.replace(/'/g, "\\'")}'`;
      }

      if (rule.when !== null && rule.when !== undefined) {
        const expectedPhp = typeof rule.when === 'string'
          ? `'${rule.when.replace(/'/g, "\\'")}'`
          : JSON.stringify(rule.when);
        lines.push(`		${keyword} ( ${expectedPhp} === ${varName} ) {`);
        lines.push(`			$classnames_instance->add( ${phpClassExpr}, true );`);
      } else if (rule.notWhen !== null && rule.notWhen !== undefined) {
        const excludedPhp = typeof rule.notWhen === 'string'
          ? `'${rule.notWhen.replace(/'/g, "\\'")}'`
          : JSON.stringify(rule.notWhen);
        lines.push(`		${keyword} ( '' !== ${varName} && ${excludedPhp} !== ${varName} ) {`);
        lines.push(`			$classnames_instance->add( ${phpClassExpr}, true );`);
      } else {
        lines.push(`		${keyword} ( '' !== ${varName} ) {`);
        lines.push(`			$classnames_instance->add( ${phpClassExpr}, true );`);
      }

      if (idx === rules.length - 1) {
        lines.push('		}');
      }
    });

    blocks.push(lines.join('\n'));
  });

  return '\n\n' + blocks.join('\n\n');
}

export function getDecoratedElementNames(diviAttributes = {}) {
  return Object.entries(diviAttributes)
    .filter(
      ([attrKey, attrDef]) =>
        attrKey !== 'module' &&
        attrKey !== 'id' &&
        attrDef?.settings?.decoration &&
        Object.keys(attrDef.settings.decoration).length > 0
    )
    .map(([attrKey]) => attrKey);
}

export function buildModuleStylesJs(decoratedElements = []) {
  const extraStyles = decoratedElements.map((attrName) =>
    [
      '',
      `    {/* ${attrName} */}`,
      '    {elements.style({',
      `      attrName: '${attrName}',`,
      '      styleProps: {',
      `        defaultPrintedStyleAttrs: defaultPrintedStyleAttrs?.${attrName}?.decoration ?? {},`,
      '      },',
      '    })}',
    ].join('\n')
  );

  return [
    '// Auto-generated by scripts/storybook-to-divi.js — safe to overwrite',
    "import React from 'react';",
    "import { StyleContainer } from '@divi/module';",
    '',
    'export const ModuleStyles = ({',
    '  attrs,',
    '  elements,',
    '  settings,',
    '  orderClass,',
    '  mode,',
    '  state,',
    '  noStyleTag,',
    '  defaultPrintedStyleAttrs,',
    '}) => (',
    '  <StyleContainer mode={mode} state={state} noStyleTag={noStyleTag}>',
    '    {/* Module */}',
    '    {elements.style({',
    "      attrName: 'module',",
    '      styleProps: {',
    '        defaultPrintedStyleAttrs: defaultPrintedStyleAttrs?.module?.decoration ?? {},',
    '        disabledOn: {',
    '          disabledModuleVisibility: settings?.disabledModuleVisibility,',
    '        },',
    '        advancedStyles: [',
    '          {',
    "            componentName: 'divi/text',",
    '            props: {',
    '              selector: `${orderClass} .et_pb_module_inner`,',
    '              attr: attrs?.module?.advanced?.text,',
    '            },',
    '          },',
    '        ],',
    '      },',
    '    })}',
    ...extraStyles,
    '  </StyleContainer>',
    ');',
    '',
  ].join('\n');
}

export function buildModuleScriptDataJs() {
  return [
    '// Auto-generated by scripts/storybook-to-divi.js — safe to overwrite',
    'export const ModuleScriptData = ({',
    '  elements,',
    '}) => (',
    '  <>',
    '    {elements.scriptData({',
    "      attrName: 'module',",
    '    })}',
    '  </>',
    ');',
    '',
  ].join('\n');
}

export function buildPhpElementStylesSnippet(decoratedElements = []) {
  if (!decoratedElements || decoratedElements.length === 0) {
    return '';
  }

  return decoratedElements
    .map((attrName) =>
      [
        '',
        `					// ${attrName}.`,
        '					$elements->style(',
        '						[',
        `							'attrName'   => '${attrName}',`,
        "							'styleProps' => [",
        `								'defaultPrintedStyleAttrs' => $default_printed_style_attrs['${attrName}']['decoration'] ?? [],`,
        '							],',
        '						]',
        '					),',
      ].join('\n')
    )
    .join('');
}

export function buildEditJsx({
  componentImportLine,
  pascalModuleName,
  editPropLines,
  decoratedElements = [],
}) {
  const styleComponentLines = [
    "      {elements.styleComponents({ attrName: 'module' })}",
    ...decoratedElements.map(
      (attrName) => `      {elements.styleComponents({ attrName: '${attrName}' })}`
    ),
  ];

  return [
    '// Auto-generated by scripts/storybook-to-divi.js — safe to overwrite',
    "import React from 'react';",
    "import { ModuleContainer } from '@divi/module';",
    "import { moduleClassnames } from './module-classnames.js';",
    "import { ModuleStyles } from './module-styles.jsx';",
    "import { ModuleScriptData } from './module-script-data.jsx';",
    componentImportLine,
    '',
    'export const ModuleEdit = ({ attrs, elements, id, name }) => {',
    "  const val = (attrPath, fallback = '') => attrPath?.desktop?.value ?? fallback;",
    '',
    '  return (',
    '    <ModuleContainer',
    '      attrs={attrs}',
    '      elements={elements}',
    '      id={id}',
    '      name={name}',
    '      stylesComponent={ModuleStyles}',
    '      scriptDataComponent={ModuleScriptData}',
    '      classnamesFunction={moduleClassnames}',
    '    >',
    ...styleComponentLines,
    `      <${pascalModuleName}`,
    ...editPropLines,
    '      />',
    '    </ModuleContainer>',
    '  );',
    '};',
    '',
  ].join('\n');
}

export function buildModuleIndexJs({
  exportConstName,
  exportMetadataName,
  hasContentSettings,
  hasDesignSettings,
}) {
  const indexImports = [
    "import metadata from './module.json';",
    "import defaultAttrs from './module-default-render-attributes.json';",
    "import conversionOutline from './conversion-outline.json';",
    "import { ModuleEdit } from './edit.jsx';",
  ];
  const settingsProps = [];

  if (hasContentSettings) {
    indexImports.push("import { SettingsContent } from './Settings/content.jsx';");
    settingsProps.push('    content: SettingsContent,');
  }
  if (hasDesignSettings) {
    indexImports.push("import { SettingsDesign } from './Settings/design.jsx';");
    settingsProps.push('    design: SettingsDesign,');
  }
  indexImports.push("import './style.scss';");

  return [
    '// Auto-generated by scripts/storybook-to-divi.js — safe to overwrite',
    ...indexImports,
    '',
    `export const ${exportMetadataName} = metadata;`,
    '',
    `export const ${exportConstName} = {`,
    '  metadata,',
    '  defaultAttrs,',
    '  conversionOutline,',
    '  renderers: {',
    '    edit: ModuleEdit,',
    '  },',
    ...(settingsProps.length > 0
      ? ['  settings: {', ...settingsProps, '  },']
      : []),
    '};',
    '',
  ].join('\n');
}
