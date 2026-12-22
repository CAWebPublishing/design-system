// scripts/divi/settings-builder.js
import {
  toTitleCase,
  toPascalCase,
  resolveDiviType,
} from './utils.js';

// Extract base attribute name from "show" prefixed keys (e.g., "showImage" -> "image")
function getShowBaseKey(key) {
  const match = key.match(/^show_?([A-Za-z0-9].*)$/i);
  if (!match) return null;
  const raw = match[1];
  return raw.charAt(0).toLowerCase() + raw.slice(1);
}

// Extract the semantic prefix for grouping (ignoring "show" prefix and the component's own name)
export function extractSemanticPrefix(key, componentName = '') {
  const withoutShow = getShowBaseKey(key) || key;
  const tokens = withoutShow
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[-_]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (tokens.length === 0) return '';

  const compTokens = componentName
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[-_]+/g, ' ')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  let idx = 0;
  if (
    compTokens.length > 0 &&
    tokens.length > compTokens.length &&
    compTokens.every((ct, i) => tokens[i].toLowerCase() === ct)
  ) {
    idx = compTokens.length;
  } else if (
    compTokens.length === 1 &&
    tokens.length > 1 &&
    tokens[0].toLowerCase() === compTokens[0]
  ) {
    idx = 1;
  }

  return tokens[idx].toLowerCase();
}

// Count how many attributes share each semantic prefix within a component
export function buildPrefixCounts(allKeys, componentName = '') {
  const counts = {};
  allKeys.forEach((key) => {
    const prefix = extractSemanticPrefix(key, componentName);
    if (prefix) {
      counts[prefix] = (counts[prefix] || 0) + 1;
    }
  });
  return counts;
}

// Normalize an explicit group override from attributes.json (meta.divi.group)
export function normalizeExplicitGroup(rawGroup) {
  if (!rawGroup || typeof rawGroup !== 'string') return null;
  const trimmed = rawGroup.trim();
  if (!trimmed) return null;
  if (/^(main|design|advanced|content)[A-Z_-]/.test(trimmed)) {
    return trimmed;
  }
  return `main${toPascalCase(trimmed)}`;
}

export function getGroupName(key, type, meta = {}, context = {}) {
  const explicit = normalizeExplicitGroup(meta.divi?.group);
  if (explicit) return explicit;

  const { componentName = '', prefixCounts = {} } = context;
  const effectiveKey = getShowBaseKey(key) || key;
  const lower = effectiveKey.toLowerCase();

  if (lower.includes('cardcolor') || lower.includes('bgcolor') || lower.includes('background')) {
    return 'designCard';
  }
  if (type === 'color') return 'designTypography';
  if (lower.includes('header') || lower === 'title' || lower.includes('heading')) return 'mainHeader';
  if (lower.includes('image') || lower.startsWith('img')) return 'mainImage';
  if (lower.includes('button') || lower.startsWith('url')) return 'mainButton';
  if (lower.includes('footer')) return 'mainFooter';
  if (lower.includes('content') || lower.includes('body')) return 'mainContent';

  const prefix = extractSemanticPrefix(key, componentName);
  if (prefix && (prefixCounts[prefix] || 0) >= 2) {
    return `main${toPascalCase(prefix)}`;
  }

  return 'mainSettings';
}

// Find the primary attribute key's groupName for a baseKey
export function resolveBaseGroupName(baseKey, attributes, fallbackType = 'text', context = {}) {
  const lowerBase = baseKey.toLowerCase();
  const candidates = [
    baseKey,
    `${baseKey}Text`,
    `${baseKey}LinkText`,
    `${baseKey}Url`,
    `${baseKey}Title`,
    `${baseKey}Heading`,
  ];

  const matchedKey =
    candidates.find((c) => attributes[c]) ||
    Object.keys(attributes).find(
      (k) => !getShowBaseKey(k) && k.toLowerCase().startsWith(lowerBase)
    );

  if (matchedKey) {
    const meta = attributes[matchedKey] || {};
    const type = resolveDiviType(meta);
    return getGroupName(matchedKey, type, meta, context);
  }

  return getGroupName(baseKey, fallbackType, {}, context);
}

export function collectGroupNames(obj, found = new Set()) {
  if (!obj || typeof obj !== 'object') return found;
  if (Array.isArray(obj)) {
    obj.forEach((entry) => collectGroupNames(entry, found));
    return found;
  }
  if (typeof obj.groupSlug === 'string' && obj.groupSlug) {
    found.add(obj.groupSlug);
  }
  if (typeof obj.groupName === 'string' && obj.groupName) {
    found.add(obj.groupName);
  }
  Object.values(obj).forEach((val) => collectGroupNames(val, found));
  return found;
}

export function getGroupPanel(groupName) {
  if (/^design/i.test(groupName)) return 'design';
  if (/^advanced/i.test(groupName)) return 'advanced';
  return 'content';
}

export function formatGroupLabel(groupName) {
  const stripped = groupName.replace(/^(main|design|advanced|content)(?=[A-Z_-])/, '');
  return toTitleCase(stripped || groupName);
}

export function buildSettingsGroups(diviAttributes, orderedGroupSlugs = []) {
  const usedGroups = collectGroupNames(diviAttributes);
  if (usedGroups.size === 0) return {};

  const orderedGroups = [
    ...orderedGroupSlugs.filter((g) => usedGroups.has(g)),
    ...[...usedGroups].filter((g) => !orderedGroupSlugs.includes(g)),
  ];

  const panelPriorities = {
    content: 0,
    design: 0,
    advanced: 0,
  };

  const groups = {};
  orderedGroups.forEach((groupName) => {
    const panel = getGroupPanel(groupName);
    panelPriorities[panel] = (panelPriorities[panel] || 0) + 1;

    groups[groupName] = {
      panel,
      priority: panelPriorities[panel],
      groupName,
      multiElements: true,
      component: {
        name: 'divi/composite',
        props: {
          groupLabel: formatGroupLabel(groupName),
        },
      },
    };
  });

  return groups;
}

// Parse Storybook `if` condition into JS path/value metadata
export function resolveConditionMeta(rawIf, attrPathMap) {
  if (!rawIf || typeof rawIf !== 'object' || !rawIf.arg) return null;

  const controllerKey = rawIf.arg;
  const controllerInfo = attrPathMap[controllerKey];
  if (!controllerInfo) return null;

  let operator = 'truthy';
  let expectedValue = true;

  if ('eq' in rawIf) {
    operator = 'eq';
    expectedValue = rawIf.eq;
  } else if ('neq' in rawIf) {
    operator = 'neq';
    expectedValue = rawIf.neq;
  } else if ('truthy' in rawIf) {
    operator = rawIf.truthy ? 'truthy' : 'falsy';
    expectedValue = Boolean(rawIf.truthy);
  }

  return {
    controllerKey,
    targetAttr: controllerInfo.targetAttr,
    attrModeBase: controllerInfo.attrModeBase,
    attrSubPath: controllerInfo.attrSubPath,
    isShowToggle: controllerInfo.isShowToggle,
    operator,
    expectedValue,
  };
}

export function buildVisibilityConditionExpr(cond, controllerVarName) {
  const { isShowToggle, operator, expectedValue } = cond;

  let normalizedExpected = expectedValue;
  if (isShowToggle && typeof expectedValue === 'boolean') {
    normalizedExpected = expectedValue ? 'on' : 'off';
  }

  if (operator === 'eq') {
    return `${controllerVarName} === ${JSON.stringify(normalizedExpected)}`;
  }
  if (operator === 'neq') {
    return `${controllerVarName} !== ${JSON.stringify(normalizedExpected)}`;
  }
  if (operator === 'falsy') {
    return `!${controllerVarName} || ${controllerVarName} === 'off'`;
  }
  return `Boolean(${controllerVarName}) && ${controllerVarName} !== 'off'`;
}

export function formatPathArray(segments) {
  return `[${segments.map((seg) => `'${seg}'`).join(', ')}]`;
}

export function getGroupFieldKey(entry, diviAttributes = {}) {
  if (entry.settingSection === 'decoration') {
    return entry.decorationField || entry.attrSubPath || entry.settingKey;
  }
  if (entry.settingSection === 'advanced') {
    return `${entry.targetAttr}${toPascalCase(entry.settingKey)}`;
  }
  if (entry.settingSection === 'innerContent') {
    const innerContentDef = diviAttributes?.[entry.targetAttr]?.settings?.innerContent;
    const isSingleItem = innerContentDef?.groupType === 'group-item' || !entry.subName;
    if (isSingleItem) {
      return `${entry.targetAttr}Innercontent`;
    }
    return entry.subName;
  }
  return entry.targetAttr;
}

export function buildPanelSettingsFile(componentExportName, entries, diviAttributes = {}) {
  const uniqueControllers = new Map();
  entries.forEach((entry) => {
    const cond = entry.condition;
    if (!uniqueControllers.has(cond.controllerKey)) {
      uniqueControllers.set(cond.controllerKey, cond);
    }
  });

  const destructuredAttrs = Array.from(
    new Set(Array.from(uniqueControllers.values()).map((c) => c.targetAttr))
  );
  const destructuredSet = new Set(destructuredAttrs);

  const controllerVarNames = new Map();
  const varDecls = [];
  uniqueControllers.forEach((cond, controllerKey) => {
    const varName = destructuredSet.has(controllerKey)
      ? `${controllerKey}Value`
      : controllerKey;
    controllerVarNames.set(controllerKey, varName);

    varDecls.push(
      cond.attrSubPath
        ? `  let ${varName} = getAttrByMode(${cond.attrModeBase})?.${cond.attrSubPath};`
        : `  let ${varName} = getAttrByMode(${cond.attrModeBase});`
    );
  });

  // Deduplicate set() targets by [groupName, fieldName] and combine distinct conditions if needed
  const groupedSetTargets = new Map();
  entries.forEach((entry) => {
    const varName = controllerVarNames.get(entry.condition.controllerKey);
    const condExpr = buildVisibilityConditionExpr(entry.condition, varName);
    const groupName = entry.settingSection === 'decoration'
      ? `${entry.targetAttr}-${entry.settingKey}`
      : (entry.groupName || 'mainSettings');
    const fieldName = getGroupFieldKey(entry, diviAttributes);
    const targetKey = `${groupName}::${fieldName}`;

    if (!groupedSetTargets.has(targetKey)) {
      groupedSetTargets.set(targetKey, {
        groupName,
        fieldName,
        condExprs: [condExpr],
      });
    } else {
      const existing = groupedSetTargets.get(targetKey);
      if (!existing.condExprs.includes(condExpr)) {
        existing.condExprs.push(condExpr);
      }
    }
  });

  const setLines = [];
  groupedSetTargets.forEach(({ groupName, fieldName, condExprs }) => {
    const pathArr = formatPathArray([groupName, 'component', 'props', 'fields', fieldName, 'visible']);
    const combinedCond = condExprs.length > 1
      ? condExprs.map((expr) => `(${expr})`).join(' && ')
      : condExprs[0];
    setLines.push(`  set(groupConfiguration, ${pathArr}, ${combinedCond});`);
  });

  return [
    '// Auto-generated by scripts/storybook-to-divi.js — safe to overwrite',
    "import { merge, set } from 'lodash';",
    "import { ModuleGroups } from '@divi/module';",
    "import { getAttrByMode } from '@divi/module-utils';",
    '',
    `export const ${componentExportName} = ({ groupConfiguration, attrs, defaultSettingsAttrs }) => {`,
    '  const attributes = merge({}, defaultSettingsAttrs, attrs);',
    ...(destructuredAttrs.length > 0
      ? [
          '',
          '  let {',
          ...destructuredAttrs.map((attr) => `    ${attr},`),
          '  } = attributes;',
        ]
      : []),
    ...(varDecls.length > 0 ? ['', ...varDecls] : []),
    ...(setLines.length > 0 ? ['', ...setLines] : []),
    '',
    '  return <ModuleGroups groups={groupConfiguration} />;',
    '};',
    '',
  ].join('\n');
}
