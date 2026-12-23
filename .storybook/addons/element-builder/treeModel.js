// .storybook/addons/element-builder/treeModel.js
import { collectClassnameExpressions, conditionExpression, evaluateClassnames, matchesCondition, validateElementClassnames, validateVisibilityRule } from '../../utils/classnameRules.js';
import { INTERPOLATION_RE, interpolateWithArgs, interpolatedTextExpression } from '../../utils/interpolation.js';

export { interpolateWithArgs, interpolatedTextExpression } from '../../utils/interpolation.js';

export const RESERVED_HTML_ATTRS = new Set([
  'class',
  'classname',
  'id',
  'style',
  'data-bind',
  'data-tag-bind',
]);

const BOOLEAN_HTML_ATTRS = new Set([
  'checked',
  'disabled',
  'hidden',
  'multiple',
  'muted',
  'open',
  'readonly',
  'required',
  'selected',
]);

const REACT_ATTR_MAP = {
  for: 'htmlFor',
  tabindex: 'tabIndex',
  readonly: 'readOnly',
  maxlength: 'maxLength',
  minlength: 'minLength',
  colspan: 'colSpan',
  rowspan: 'rowSpan',
  autocomplete: 'autoComplete',
  autofocus: 'autoFocus',
  contenteditable: 'contentEditable',
  crossorigin: 'crossOrigin',
  datetime: 'dateTime',
  enctype: 'encType',
  formaction: 'formAction',
  inputmode: 'inputMode',
  novalidate: 'noValidate',
  spellcheck: 'spellCheck',
  srcdoc: 'srcDoc',
  srcset: 'srcSet',
  usemap: 'useMap',
};

const VALID_ATTR_NAME_RE = /^[a-zA-Z_:][a-zA-Z0-9_.:-]*$/;
const SINGLE_INTERPOLATION_RE = /^\{\{\s*([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\}\}$/;

export function getClassRuleOperator(rule) {
  const hasWhen = Object.hasOwn(rule, 'when');
  const hasNotWhen = Object.hasOwn(rule, 'notWhen');
  return hasWhen && hasNotWhen ? 'both' : hasWhen ? 'when' : hasNotWhen ? 'notWhen' : '';
}

export function setClassRuleOperator(rule, operator) {
  const { when, notWhen, ...rest } = rule;
  return {
    ...rest,
    [operator]: operator === 'when' ? (when ?? notWhen ?? '') : (notWhen ?? when ?? ''),
  };
}

export function previewableElements(nodes, attributeKeys) {
  return nodes.map((node) => {
    const classnames = node.attrs?.classnames;
    const { visibility, ...rest } = node;
    return {
      ...rest,
      ...(!validateVisibilityRule(visibility, attributeKeys) && visibility !== undefined ? { visibility } : {}),
      attrs: {
        ...node.attrs,
        classnames: Array.isArray(classnames)
          ? classnames.filter((rule) => !validateElementClassnames([rule], node.classBind, node.bind, attributeKeys))
          : classnames,
      },
      children: previewableElements(node.children || [], attributeKeys),
    };
  });
}

export function validateHtmlAttrName(rawName) {
  const name = String(rawName || '').trim();
  if (!name) return null;
  if (!VALID_ATTR_NAME_RE.test(name)) {
    return `"${name}" is not a valid HTML attribute name.`;
  }
  if (RESERVED_HTML_ATTRS.has(name.toLowerCase())) {
    return `"${name}" is reserved; use its dedicated field above.`;
  }
  return null;
}

export function makeNodeId() {
  return `el-${Math.random().toString(36).slice(2, 9)}`;
}

export function createNode(tag = 'div') {
  return {
    id: makeNodeId(),
    tag,
    tagBind: '',
    attrs: {
      classnames: [],
      id: '',
      style: {},
    },
    htmlAttrs: {},
    text: '',
    bind: '',
    children: [],
  };
}

export function flattenTree(nodes, depth = 0, parentId = null, out = []) {
  nodes.forEach((node, index) => {
    out.push({
      node,
      depth,
      parentId,
      index,
      siblingCount: nodes.length,
    });
    if (Array.isArray(node.children) && node.children.length > 0) {
      flattenTree(node.children, depth + 1, node.id, out);
    }
  });
  return out;
}

export function findNode(nodes, targetId) {
  for (const node of nodes) {
    if (node.id === targetId) return node;
    if (Array.isArray(node.children)) {
      const found = findNode(node.children, targetId);
      if (found) return found;
    }
  }
  return null;
}

export function updateNode(nodes, targetId, updater) {
  return nodes.map((node) => {
    if (node.id === targetId) {
      return updater(node);
    }
    if (Array.isArray(node.children) && node.children.length > 0) {
      return {
        ...node,
        children: updateNode(node.children, targetId, updater),
      };
    }
    return node;
  });
}

export function appendChildNode(nodes, parentId, child) {
  if (!parentId) {
    return [...nodes, child];
  }
  return updateNode(nodes, parentId, (node) => ({
    ...node,
    children: [...(node.children || []), child],
  }));
}

export function removeNode(nodes, targetId) {
  return nodes
    .filter((node) => node.id !== targetId)
    .map((node) => ({
      ...node,
      children: Array.isArray(node.children)
        ? removeNode(node.children, targetId)
        : [],
    }));
}

export function moveSibling(nodes, targetId, offset) {
  const idx = nodes.findIndex((node) => node.id === targetId);
  if (idx !== -1) {
    const nextIdx = idx + offset;
    if (nextIdx < 0 || nextIdx >= nodes.length) {
      return nodes;
    }
    const copy = [...nodes];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    return copy;
  }
  return nodes.map((node) => ({
    ...node,
    children: Array.isArray(node.children)
      ? moveSibling(node.children, targetId, offset)
      : [],
  }));
}

const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

const VALID_TAG_RE = /^[a-z][a-z0-9-]*$/;

export function resolveTagName(fallbackTag, dynamicValue) {
  const fallback = String(fallbackTag || 'div').trim().toLowerCase();
  const candidate =
    typeof dynamicValue === 'string' ? dynamicValue.trim().toLowerCase() : '';
  if (!candidate || !VALID_TAG_RE.test(candidate) || VOID_TAGS.has(candidate)) {
    return fallback;
  }
  return candidate;
}

function toPascalCase(slug = '') {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

function toReactAttrName(name) {
  const lower = name.trim().toLowerCase();
  return REACT_ATTR_MAP[lower] || name.trim();
}

export function resolveLiveHtmlAttrs(htmlAttrs = {}, args = {}) {
  const props = {};
  for (const [rawName, rawVal] of Object.entries(htmlAttrs)) {
    const name = rawName.trim();
    if (!name || validateHtmlAttrName(name)) continue;
    const lower = name.toLowerCase();
    const stringValue = String(rawVal ?? '');
    const singleMatch = stringValue.trim().match(SINGLE_INTERPOLATION_RE);
    let value = typeof rawVal === 'string' ? interpolateWithArgs(rawVal, args) : rawVal ?? '';
    if (BOOLEAN_HTML_ATTRS.has(lower)) {
      if (singleMatch) value = Boolean(args[singleMatch[1]]);
      else if (typeof value !== 'boolean') {
        const normalized = String(value).trim().toLowerCase();
        if (normalized === '' || normalized === 'true') value = true;
        else if (normalized === 'false') value = false;
      }
    }
    props[toReactAttrName(name)] = value;
  }
  return props;
}

function formatPreviewHtmlAttr(rawName, rawVal, args = {}) {
  const name = rawName.trim();
  const lower = name.toLowerCase();
  if (!name || validateHtmlAttrName(name)) return null;

  const interpolated =
    typeof rawVal === 'string' ? interpolateWithArgs(rawVal, args) : rawVal;

  if (BOOLEAN_HTML_ATTRS.has(lower)) {
    const normalized = String(interpolated ?? '').trim().toLowerCase();
    if (interpolated === false || normalized === 'false') return null;
    if (interpolated === true || normalized === '' || normalized === 'true') {
      return name;
    }
  }

  return `${name}="${String(interpolated ?? '')}"`;
}

function formatPreviewJsxHtmlAttr(rawName, rawVal) {
  const name = rawName.trim();
  const lower = name.toLowerCase();
  if (!name || validateHtmlAttrName(name)) return null;
  const jsxName = toReactAttrName(name);

  if (BOOLEAN_HTML_ATTRS.has(lower)) {
    if (rawVal === true) return `${jsxName}={true}`;
    if (rawVal === false) return `${jsxName}={false}`;
    const trimmed = String(rawVal ?? '').trim();
    const singleMatch = trimmed.match(SINGLE_INTERPOLATION_RE);
    if (singleMatch) {
      return `${jsxName}={Boolean(values.${singleMatch[1]})}`;
    }
    if (trimmed === '' || trimmed.toLowerCase() === 'true') {
      return `${jsxName}={true}`;
    }
    if (trimmed.toLowerCase() === 'false') {
      return `${jsxName}={false}`;
    }
  }

  const strVal = String(rawVal ?? '');
  const singleMatch = strVal.trim().match(SINGLE_INTERPOLATION_RE);
  if (singleMatch) {
    return `${jsxName}={values.${singleMatch[1]} ?? ''}`;
  }
  if (INTERPOLATION_RE.test(strVal)) {
    INTERPOLATION_RE.lastIndex = 0;
    const escaped = strVal
      .replace(/\\/g, '\\\\')
      .replace(/`/g, '\\`')
      .replace(/\$\{/g, '\\${')
      .replace(INTERPOLATION_RE, (_, key) => `\${values.${key} ?? ''}`);
    return `${jsxName}={\`${escaped}\`}`;
  }
  return `${jsxName}=${JSON.stringify(strVal)}`;
}

export function resolvePreviewText(node, args = {}) {
  const staticText = interpolateWithArgs(typeof node.text === 'string' ? node.text : '', args);
  const bindKey = typeof node.bind === 'string' ? node.bind.trim() : '';
  if (!bindKey || !args || typeof args !== 'object') {
    return staticText;
  }
  const argVal = args[bindKey];
  const argText =
    typeof argVal === 'string' || typeof argVal === 'number'
      ? String(argVal)
      : '';
  return argText || staticText;
}

export function previewHtml(nodes, args = {}, depth = 0, attributes = {}, isRoot = true) {
  const safeArgs = typeof args === 'number' ? {} : args || {};
  const safeDepth = typeof args === 'number' ? args : depth;

  return nodes
    .map((node, index) => {
      if (node.visibility && !matchesCondition(node.visibility, safeArgs)) return '';
      const indent = '  '.repeat(safeDepth);
      const tagBindKey = typeof node.tagBind === 'string' ? node.tagBind.trim() : '';
      const resolvedTag = resolveTagName(
        node.tag,
        tagBindKey ? safeArgs[tagBindKey] : undefined
      );
      const attrs = node.attrs || {};
      const parts = [];
      const bindKey = typeof node.bind === 'string' ? node.bind.trim() : '';
      const root = isRoot && index === 0;
      const classes = [
        ...evaluateClassnames(root ? attributes.attrs?.classnames : null, safeArgs),
        ...evaluateClassnames(attrs.classnames, safeArgs, node.classBind?.trim() || bindKey || null, { interpolateStatic: true }),
        ...evaluateClassnames(attributes[bindKey]?.attrs?.classnames, safeArgs, bindKey || null),
      ];
      if (root) {
        for (const [key, definition] of Object.entries(attributes)) {
          if (key !== 'attrs' && key !== bindKey) {
            classes.push(...evaluateClassnames(definition?.attrs?.classnames, safeArgs, key));
          }
        }
        if (safeArgs.className) classes.push(safeArgs.className);
      }
      if (classes.length > 0) {
        const classValue = classes.join(' ')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
        parts.push(`class="${classValue}"`);
      }
      if (attrs.id) parts.push(`id="${attrs.id}"`);
      if (attrs.style && Object.keys(attrs.style).length > 0) {
        const inline = Object.entries(attrs.style)
          .map(([k, v]) => `${k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}: ${v}`)
          .join('; ');
        if (inline) parts.push(`style="${inline}"`);
      }
      if (node.htmlAttrs && typeof node.htmlAttrs === 'object') {
        for (const [attrName, attrVal] of Object.entries(node.htmlAttrs)) {
          const formatted = formatPreviewHtmlAttr(attrName, attrVal, safeArgs);
          if (formatted) parts.push(formatted);
        }
      }
      const open = parts.length > 0 ? `<${resolvedTag} ${parts.join(' ')}>` : `<${resolvedTag}>`;
      if (VOID_TAGS.has(resolvedTag)) return `${indent}${open}`;

      const resolvedText = resolvePreviewText(node, safeArgs);
      const children = Array.isArray(node.children) ? node.children : [];
      if (children.length === 0) {
        return `${indent}${open}${resolvedText}</${resolvedTag}>`;
      }
      const lines = [`${indent}${open}`];
      if (resolvedText.trim()) lines.push(`${indent}  ${resolvedText}`);
      const childHtml = previewHtml(children, safeArgs, safeDepth + 1, attributes, false);
      if (childHtml) lines.push(childHtml);
      lines.push(`${indent}</${resolvedTag}>`);
      return lines.join('\n');
    })
    .filter(Boolean)
    .join('\n');
}

function previewNodeJsx(
  node,
  attributes = {},
  depth = 2,
  isRoot = false,
  tagBindings = []
) {
  const indent = '  '.repeat(depth);
  if (node.visibility) {
    // A JSX expression must enclose the entire subtree, not just its opening tag.
    const { visibility, ...unconditionalNode } = node;
    return `${indent}{${conditionExpression(visibility)} && (\n${previewNodeJsx(unconditionalNode, attributes, depth + 1, isRoot, tagBindings)}\n${indent})}`;
  }
  const fallbackTag = (node.tag || 'div').trim().toLowerCase();
  const tagBindKey =
    typeof node.tagBind === 'string' && node.tagBind.trim()
      ? node.tagBind.trim()
      : '';
  let jsxTag = fallbackTag;

  if (tagBindKey && !VOID_TAGS.has(fallbackTag)) {
    jsxTag = `Tag${tagBindings.length}`;
    tagBindings.push(
      `const ${jsxTag} = /^[a-z][a-z0-9-]*$/.test(String(values.${tagBindKey} || '').trim().toLowerCase()) ? String(values.${tagBindKey}).trim().toLowerCase() : ${JSON.stringify(fallbackTag)};`
    );
  }

  const attrs = node.attrs || {};
  const bindKey = typeof node.bind === 'string' && node.bind.trim() ? node.bind.trim() : '';
  const boundDef = bindKey && attributes[bindKey] ? attributes[bindKey] : null;
  const rootAttrs = isRoot && attributes.attrs && typeof attributes.attrs === 'object'
    ? attributes.attrs
    : null;

  const classExprs = [
    ...collectClassnameExpressions(rootAttrs?.classnames, null),
    ...collectClassnameExpressions(attrs.classnames, node.classBind?.trim() || bindKey || null, { interpolateStatic: true }),
    ...collectClassnameExpressions(boundDef?.attrs?.classnames, bindKey || null),
  ];

  if (isRoot) {
    for (const [attrKey, def] of Object.entries(attributes)) {
      if (attrKey === 'attrs' || attrKey === bindKey) continue;
      if (def?.attrs?.classnames) {
        classExprs.push(
          ...collectClassnameExpressions(def.attrs.classnames, attrKey)
        );
      }
    }
    classExprs.push('values.className');
  }

  const jsxProps = [];
  if (classExprs.length > 0) {
    jsxProps.push(`className={[${classExprs.join(', ')}].filter(Boolean).join(' ')}`);
  }

  const resolvedId = attrs.id || boundDef?.attrs?.id || rootAttrs?.id || '';
  if (resolvedId) {
    jsxProps.push(`id={${JSON.stringify(resolvedId)}}`);
  }

  const mergedStyle = {
    ...(rootAttrs?.style || {}),
    ...(boundDef?.attrs?.style || {}),
    ...(attrs.style || {}),
  };
  if (Object.keys(mergedStyle).length > 0) {
    jsxProps.push(`style={${JSON.stringify(mergedStyle)}}`);
  }

  if (node.htmlAttrs && typeof node.htmlAttrs === 'object') {
    for (const [attrName, attrVal] of Object.entries(node.htmlAttrs)) {
      const formatted = formatPreviewJsxHtmlAttr(attrName, attrVal);
      if (formatted) jsxProps.push(formatted);
    }
  }

  const openTag = jsxProps.length > 0 ? `<${jsxTag} ${jsxProps.join(' ')}>` : `<${jsxTag}>`;
  if (VOID_TAGS.has(fallbackTag)) return `${indent}${openTag.slice(0, -1)} />`;

  const children = Array.isArray(node.children) ? node.children : [];
  const text = typeof node.text === 'string' ? node.text : '';
  const textExpression = interpolatedTextExpression(text);

  if (children.length === 0) {
    if (bindKey) {
      const content = text
        ? `{values.${bindKey} || ${textExpression ?? JSON.stringify(text)}}`
        : `{values.${bindKey} ?? ''}`;
      return `${indent}${openTag}${content}</${jsxTag}>`;
    }
    return `${indent}${openTag}${textExpression ? `{${textExpression}}` : text}</${jsxTag}>`;
  }

  const lines = [`${indent}${openTag}`];
  if (bindKey) {
    lines.push(
      `${indent}  ${text ? `{values.${bindKey} || ${textExpression ?? JSON.stringify(text)}}` : `{values.${bindKey} ?? ''}`}`
    );
  } else if (text.trim()) {
    lines.push(`${indent}  ${textExpression ? `{${textExpression}}` : text}`);
  }
  for (const child of children) {
    lines.push(previewNodeJsx(child, attributes, depth + 1, false, tagBindings));
  }
  lines.push(`${indent}</${jsxTag}>`);
  return lines.join('\n');
}

export function previewJsx(slug, nodes, attributes = {}, args = {}) {
  const componentName = toPascalCase(slug) || 'Component';
  const tagBindings = [];
  const body =
    nodes.length === 1 && !nodes[0].visibility
      ? previewNodeJsx(nodes[0], attributes, 2, true, tagBindings)
      : [
          '    <>',
          ...nodes.map((el, idx) =>
            previewNodeJsx(el, attributes, 3, idx === 0, tagBindings)
          ),
          '    </>',
        ].join('\n');

  const tagDecls =
    tagBindings.length > 0
      ? `${tagBindings.map((line) => `  ${line}`).join('\n')}\n`
      : '';

  const boundKeys = new Set(
    flattenTree(nodes)
      .flatMap((row) => {
        const htmlAttrKeys = Object.values(row.node.htmlAttrs || {}).flatMap((v) =>
          typeof v === 'string'
            ? [...v.matchAll(INTERPOLATION_RE)].map((m) => m[1])
            : []
        );
        const textKeys = typeof row.node.text === 'string'
          ? [...row.node.text.matchAll(INTERPOLATION_RE)].map((m) => m[1])
          : [];
        const classnames = row.node.attrs?.classnames;
        const classKeys = (Array.isArray(classnames) ? classnames : [classnames]).flatMap((rule) =>
          typeof rule === 'string' ? [...rule.matchAll(INTERPOLATION_RE)].map((m) => m[1]) : []
        );
        return [row.node.bind?.trim(), row.node.tagBind?.trim(), row.node.visibility?.attr, ...htmlAttrKeys, ...textKeys, ...classKeys];
      })
      .filter(Boolean)
  );
  const liveEntries = Object.entries(args || {}).filter(
    ([k, v]) => boundKeys.has(k) && v !== undefined
  );
  const liveComment =
    liveEntries.length > 0
      ? `  // Live Controls args: ${JSON.stringify(Object.fromEntries(liveEntries))}\n`
      : '';

  return `import defaultAttributes from './default-attributes.json';
import './styles.scss';

export default function ${componentName}(props) {
  const values = { ...defaultAttributes, ...props };
${tagDecls}${liveComment}
  return (
${body}
  );
}
`;
}
