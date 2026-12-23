// .storybook/utils/elementsApi.js
import fs from 'node:fs';
import path from 'node:path';
import {
  collectClassnameExpressions,
  conditionExpression,
  validateElementClassnames,
  validateVisibilityRule,
} from './classnameRules.js';
import { interpolatedTextExpression } from './interpolation.js';

const ALLOWED_ROOTS = [
  path.resolve('src/components'),
  path.resolve('src/semantics'),
];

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

const RESERVED_HTML_ATTRS = new Set([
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

const VALID_TAG_RE = /^[a-z][a-z0-9-]*$/;
const VALID_ATTR_NAME_RE = /^[a-zA-Z_:][a-zA-Z0-9_.:-]*$/;
const INTERPOLATION_RE = /\{\{\s*([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\}\}/g;
const SINGLE_INTERPOLATION_RE = /^\{\{\s*([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\}\}$/;

function isInsideAllowedRoot(targetDir) {
  const resolved = path.resolve(targetDir);
  return ALLOWED_ROOTS.some(
    (root) => resolved === root || resolved.startsWith(`${root}${path.sep}`)
  );
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw || '{}'));
      } catch (err) {
        reject(new Error(`Invalid JSON body: ${err.message}`));
      }
    });
    req.on('error', reject);
  });
}

function readJsonSafe(filePath) {
  if (!fs.existsSync(filePath)) return {};
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function getAttributeKeys(attributes = {}) {
  if (!attributes || typeof attributes !== 'object' || Array.isArray(attributes)) {
    return [];
  }
  return Object.keys(attributes).filter((key) => key !== 'attrs');
}

function toPascalCase(slug = '') {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(value = '') {
  return escapeHtml(value).replace(/"/g, '&quot;');
}

function toReactAttrName(name) {
  const lower = name.trim().toLowerCase();
  return REACT_ATTR_MAP[lower] || name.trim();
}

function formatStyleObject(styleObj) {
  return Object.entries(styleObj)
    .filter(([, val]) => val !== undefined && val !== null && String(val).trim() !== '')
    .map(([prop, val]) => {
      const kebab = prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
      return `${kebab}: ${String(val).trim()}`;
    })
    .join('; ');
}

export function validateNode(node, nodePath = 'root', attributeKeys) {
  if (!node || typeof node !== 'object' || Array.isArray(node)) {
    return `${nodePath} must be an object.`;
  }
  if (typeof node.tag !== 'string' || !VALID_TAG_RE.test(node.tag.trim())) {
    return `${nodePath}.tag must be a lowercase HTML tag name.`;
  }
  if (node.tagBind !== undefined && typeof node.tagBind !== 'string') {
    return `${nodePath}.tagBind must be a string.`;
  }
  if (node.classBind !== undefined && typeof node.classBind !== 'string') {
    return `${nodePath}.classBind must be a string.`;
  }
  const visibilityError = validateVisibilityRule(node.visibility, attributeKeys);
  if (visibilityError) return `${nodePath}.${visibilityError}`;
  if (node.attrs !== undefined) {
    if (!node.attrs || typeof node.attrs !== 'object' || Array.isArray(node.attrs)) {
      return `${nodePath}.attrs must be an object.`;
    }
    if (
      node.attrs.classnames !== undefined &&
      !Array.isArray(node.attrs.classnames) &&
      typeof node.attrs.classnames !== 'string'
    ) {
      return `${nodePath}.attrs.classnames must be a string or array.`;
    }
    if (node.attrs.classnames !== undefined) {
      const classnamesError = validateElementClassnames(node.attrs.classnames, node.classBind, node.bind, attributeKeys);
      if (classnamesError) {
        return `${nodePath}.attrs.classnames ${classnamesError}`;
      }
    }
    if (node.attrs.id !== undefined && typeof node.attrs.id !== 'string') {
      return `${nodePath}.attrs.id must be a string.`;
    }
    if (
      node.attrs.style !== undefined &&
      (!node.attrs.style || typeof node.attrs.style !== 'object' || Array.isArray(node.attrs.style))
    ) {
      return `${nodePath}.attrs.style must be an object.`;
    }
  }
  if (node.htmlAttrs !== undefined) {
    if (
      !node.htmlAttrs ||
      typeof node.htmlAttrs !== 'object' ||
      Array.isArray(node.htmlAttrs)
    ) {
      return `${nodePath}.htmlAttrs must be an object.`;
    }
    for (const [rawName, rawVal] of Object.entries(node.htmlAttrs)) {
      const name = rawName.trim();
      if (!name) continue;
      if (!VALID_ATTR_NAME_RE.test(name)) {
        return `${nodePath}.htmlAttrs contains invalid attribute name "${name}".`;
      }
      if (RESERVED_HTML_ATTRS.has(name.toLowerCase())) {
        return `${nodePath}.htmlAttrs cannot use reserved attribute "${name}". Use the dedicated field instead.`;
      }
      if (
        rawVal !== null &&
        rawVal !== undefined &&
        !['string', 'number', 'boolean'].includes(typeof rawVal)
      ) {
        return `${nodePath}.htmlAttrs["${name}"] must be a string, number, or boolean.`;
      }
    }
  }
  if (node.children !== undefined) {
    if (!Array.isArray(node.children)) {
      return `${nodePath}.children must be an array.`;
    }
    for (let i = 0; i < node.children.length; i += 1) {
      const childErr = validateNode(node.children[i], `${nodePath}.children[${i}]`, attributeKeys);
      if (childErr) return childErr;
    }
  }
  return null;
}

function formatHtmlAttrPart(rawName, rawVal) {
  const name = rawName.trim();
  const lower = name.toLowerCase();
  if (!name || RESERVED_HTML_ATTRS.has(lower)) return null;

  if (BOOLEAN_HTML_ATTRS.has(lower)) {
    const normalized = String(rawVal ?? '').trim().toLowerCase();
    if (rawVal === false || normalized === 'false') return null;
    if (rawVal === true || normalized === '' || normalized === 'true') {
      return name;
    }
  }

  return `${name}="${escapeAttr(String(rawVal ?? ''))}"`;
}

function formatJsxHtmlAttr(rawName, rawVal) {
  const name = rawName.trim();
  const lower = name.toLowerCase();
  if (!name || RESERVED_HTML_ATTRS.has(lower)) return null;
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

export function renderNodeToHtml(node, depth = 0) {
  const indent = '  '.repeat(depth);
  const tag = node.tag.trim().toLowerCase();
  const attrs = node.attrs || {};
  const attrParts = [];

  const classList = Array.isArray(attrs.classnames)
    ? attrs.classnames.filter((c) => typeof c === 'string' && c.trim())
    : typeof attrs.classnames === 'string' && attrs.classnames.trim()
      ? [attrs.classnames.trim()]
      : [];

  if (classList.length > 0) {
    attrParts.push(`class="${escapeAttr(classList.join(' '))}"`);
  }
  if (typeof attrs.id === 'string' && attrs.id.trim()) {
    attrParts.push(`id="${escapeAttr(attrs.id.trim())}"`);
  }
  if (attrs.style && typeof attrs.style === 'object') {
    const inlineStyle = formatStyleObject(attrs.style);
    if (inlineStyle) {
      attrParts.push(`style="${escapeAttr(inlineStyle)}"`);
    }
  }
  if (node.htmlAttrs && typeof node.htmlAttrs === 'object') {
    for (const [attrName, attrVal] of Object.entries(node.htmlAttrs)) {
      const formatted = formatHtmlAttrPart(attrName, attrVal);
      if (formatted) attrParts.push(formatted);
    }
  }
  const openTag = attrParts.length > 0 ? `<${tag} ${attrParts.join(' ')}>` : `<${tag}>`;

  if (VOID_TAGS.has(tag)) {
    return `${indent}${openTag}`;
  }

  const children = Array.isArray(node.children) ? node.children : [];
  const text = typeof node.text === 'string' ? node.text : '';

  if (children.length === 0) {
    return `${indent}${openTag}${escapeHtml(text)}</${tag}>`;
  }

  const lines = [`${indent}${openTag}`];
  if (text.trim()) {
    lines.push(`${indent}  ${escapeHtml(text)}`);
  }
  for (const child of children) {
    lines.push(renderNodeToHtml(child, depth + 1));
  }
  lines.push(`${indent}</${tag}>`);
  return lines.join('\n');
}

function renderNodeToJsx(
  node,
  attributes = {},
  depth = 2,
  isRoot = false,
  tagBindings = []
) {
  const indent = '  '.repeat(depth);
  if (node.visibility) {
    const { visibility, ...unconditionalNode } = node;
    return `${indent}{${conditionExpression(visibility)} && (\n${renderNodeToJsx(unconditionalNode, attributes, depth + 1, isRoot, tagBindings)}\n${indent})}`;
  }
  const fallbackTag = node.tag.trim().toLowerCase();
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
      const formatted = formatJsxHtmlAttr(attrName, attrVal);
      if (formatted) jsxProps.push(formatted);
    }
  }

  const openTag = jsxProps.length > 0 ? `<${jsxTag} ${jsxProps.join(' ')}>` : `<${jsxTag}>`;

  if (VOID_TAGS.has(fallbackTag)) {
    return `${indent}${openTag.slice(0, -1)} />`;
  }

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
    return `${indent}${openTag}${textExpression ? `{${textExpression}}` : escapeHtml(text)}</${jsxTag}>`;
  }

  const lines = [`${indent}${openTag}`];
  if (bindKey) {
    lines.push(
      `${indent}  ${text ? `{values.${bindKey} || ${textExpression ?? JSON.stringify(text)}}` : `{values.${bindKey} ?? ''}`}`
    );
  } else if (text.trim()) {
    lines.push(`${indent}  ${textExpression ? `{${textExpression}}` : escapeHtml(text)}`);
  }
  for (const child of children) {
    lines.push(renderNodeToJsx(child, attributes, depth + 1, false, tagBindings));
  }
  lines.push(`${indent}</${jsxTag}>`);
  return lines.join('\n');
}

export function renderElementsToJsx(slug, elements, attributes = {}) {
  const componentName = toPascalCase(slug) || 'Component';
  const tagBindings = [];
  const body =
    elements.length === 1 && !elements[0].visibility
      ? renderNodeToJsx(elements[0], attributes, 2, true, tagBindings)
      : [
          '    <>',
          ...elements.map((el, idx) =>
            renderNodeToJsx(el, attributes, 3, idx === 0, tagBindings)
          ),
          '    </>',
        ].join('\n');

  const tagDecls =
    tagBindings.length > 0
      ? `${tagBindings.map((line) => `  ${line}`).join('\n')}\n`
      : '';

  return `import defaultAttributes from './default-attributes.json';
import './styles.scss';

export default function ${componentName}(props) {
  const values = { ...defaultAttributes, ...props };
${tagDecls}
  return (
${body}
  );
}
`;
}

function getDefaultElements(dir) {
  const slug = path.basename(dir);
  return [
    {
      id: 'el-root',
      tag: 'div',
      tagBind: '',
      attrs: { classnames: [slug] },
      htmlAttrs: {},
      text: '',
      bind: '',
      children: [],
    },
  ];
}

export function registerElementsMiddleware(app) {
  app.get('/__caweb/elements', (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const componentDir = url.searchParams.get('componentDir') || '';
      if (!componentDir) {
        sendJson(res, 400, { error: 'componentDir query parameter is required.' });
        return;
      }

      const dir = path.resolve(componentDir);
      if (!isInsideAllowedRoot(dir)) {
        sendJson(res, 403, {
          error: 'Target directory must be under src/components or src/semantics.',
        });
        return;
      }

      const slug = path.basename(dir);
      const elementsPath = path.join(dir, 'elements.json');
      const htmlPath = path.join(dir, `${slug}.html`);
      const jsxPath = path.join(dir, `${slug}.jsx`);
      const attributes = readJsonSafe(path.join(dir, 'attributes.json'));
      const attributeKeys = getAttributeKeys(attributes);
      const elements = fs.existsSync(elementsPath)
        ? JSON.parse(fs.readFileSync(elementsPath, 'utf8'))
        : getDefaultElements(dir);
      const html = fs.existsSync(htmlPath)
        ? fs.readFileSync(htmlPath, 'utf8')
        : `${elements.map((el) => renderNodeToHtml(el)).join('\n')}\n`;
      const jsx = fs.existsSync(jsxPath)
        ? fs.readFileSync(jsxPath, 'utf8')
        : renderElementsToJsx(slug, elements, attributes);

      sendJson(res, 200, { elements, html, jsx, attributeKeys });
    } catch (err) {
      sendJson(res, 500, { error: err.message });
    }
  });

  app.post('/__caweb/elements', async (req, res) => {
    try {
      const { componentDir, elements } = await readBody(req);
      if (!componentDir || !Array.isArray(elements) || elements.length === 0) {
        sendJson(res, 400, {
          error: 'componentDir and a non-empty elements array are required.',
        });
        return;
      }

      const dir = path.resolve(componentDir);
      if (!isInsideAllowedRoot(dir)) {
        sendJson(res, 403, {
          error: 'Target directory must be under src/components or src/semantics.',
        });
        return;
      }

      const slug = path.basename(dir);
      const attributes = readJsonSafe(path.join(dir, 'attributes.json'));
      const attributeKeys = getAttributeKeys(attributes);
      for (let i = 0; i < elements.length; i += 1) {
        const err = validateNode(elements[i], `elements[${i}]`, attributeKeys);
        if (err) {
          sendJson(res, 400, { error: err });
          return;
        }
      }

      fs.mkdirSync(dir, { recursive: true });
      const elementsPath = path.join(dir, 'elements.json');
      const htmlPath = path.join(dir, `${slug}.html`);
      const jsxPath = path.join(dir, `${slug}.jsx`);
      const html = `${elements.map((el) => renderNodeToHtml(el)).join('\n')}\n`;
      const jsx = renderElementsToJsx(slug, elements, attributes);

      fs.writeFileSync(elementsPath, `${JSON.stringify(elements, null, 2)}\n`, 'utf8');
      fs.writeFileSync(htmlPath, html, 'utf8');
      fs.writeFileSync(jsxPath, jsx, 'utf8');

      sendJson(res, 200, { ok: true, elements, html, jsx, attributeKeys });
    } catch (err) {
      sendJson(res, 500, { error: err.message });
    }
  });
}
