// .storybook/utils/attributesApi.js
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { validateClassnames } from './classnameRules.js';

const ALLOWED_ROOTS = [
  path.resolve('src/components'),
  path.resolve('src/semantics'),
];

const VALID_TYPES = new Set(['string', 'number', 'boolean', 'array', 'object']);
const VALID_IF_OPERATORS = new Set(['eq', 'neq', 'truthy', 'exists', 'includes']);
const VALID_ATTRS_KEYS = new Set(['classnames', 'id', 'style']);
const VALID_VALIDATION_KEYS = new Set([
  'type',
  'domain',
  'allowRelative',
  'required',
  'itemField',
]);
const VALID_VALIDATION_TYPES = new Set(['url', 'email', 'any']);
const VALID_D4_OBJECT_KEYS = new Set(['name', 'expand']);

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

function readJsonFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeJsonFile(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`);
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

function reorderObjectKeys(source, orderedKeys, { pinAttrsFirst = false } = {}) {
  const next = {};
  if (pinAttrsFirst && Object.prototype.hasOwnProperty.call(source, 'attrs')) {
    next.attrs = source.attrs;
  }
  for (const key of orderedKeys) {
    if (key === 'attrs' && pinAttrsFirst) continue;
    if (Object.prototype.hasOwnProperty.call(source, key)) {
      next[key] = source[key];
    }
  }
  for (const key of Object.keys(source)) {
    if (!Object.prototype.hasOwnProperty.call(next, key)) {
      next[key] = source[key];
    }
  }
  return next;
}

function sortAndRenumberAttributes(attrs, defaults, { trustKeyOrder = false } = {}) {
  const entries = Object.entries(attrs).filter(([k]) => k !== 'attrs');

  const ordered = trustKeyOrder
    ? entries
    : entries
        .map(([key, def], index) => {
          const raw = Number(def?.priority);
          const priority =
            Number.isFinite(raw) && raw > 0 ? raw : Number.MAX_SAFE_INTEGER;
          return { key, def, priority, index };
        })
        .sort((a, b) => a.priority - b.priority || a.index - b.index)
        .map(({ key, def }) => [key, def]);

  const nextAttrs = {};
  if (Object.prototype.hasOwnProperty.call(attrs, 'attrs')) {
    nextAttrs.attrs = attrs.attrs;
  }

  const nextDefaults = {};
  ordered.forEach(([key, def], idx) => {
    nextAttrs[key] = { ...def, priority: idx + 1 };
    if (Object.prototype.hasOwnProperty.call(defaults, key)) {
      nextDefaults[key] = defaults[key];
    }
  });

  return { nextAttrs, nextDefaults };
}

function validateAttrsObject(attrs, { root = false, attributeKeys = [] } = {}) {
  if (!attrs || typeof attrs !== 'object' || Array.isArray(attrs)) {
    return 'attrs must be an object.';
  }
  for (const k of Object.keys(attrs)) {
    if (!VALID_ATTRS_KEYS.has(k)) {
      return `Unsupported attrs key: "${k}" (allowed: classnames, id, style).`;
    }
  }
  if (attrs.classnames !== undefined) {
    const error = validateClassnames(attrs.classnames, { root });
    if (error) return error;
    if (root && Array.isArray(attrs.classnames)) {
      const missing = attrs.classnames.find(
        (rule) => typeof rule === 'object' && !attributeKeys.includes(rule.attr)
      );
      if (missing) return `Unknown controlling attribute: "${missing.attr}".`;
    }
  }
  if (attrs.id !== undefined && typeof attrs.id !== 'string') {
    return 'attrs.id must be a string.';
  }
  if (
    attrs.style !== undefined &&
    (!attrs.style || typeof attrs.style !== 'object' || Array.isArray(attrs.style))
  ) {
    return 'attrs.style must be an object.';
  }
  return null;
}

function validateDefinition(definition) {
  if (!definition || typeof definition !== 'object' || Array.isArray(definition)) {
    return 'Attribute definition must be an object.';
  }
  const displayLabel = definition.label ?? definition.name;
  if (typeof displayLabel !== 'string' || !displayLabel.trim()) {
    return 'label (or name) must be a non-empty string.';
  }
  if (definition.type !== undefined && !VALID_TYPES.has(definition.type)) {
    return 'type must be one of: string, number, boolean, array, object.';
  }
  if (definition.labels !== undefined && !Array.isArray(definition.options)) {
    return 'labels requires an options array.';
  }
  if (definition.attrs !== undefined) {
    const attrsErr = validateAttrsObject(definition.attrs);
    if (attrsErr) return attrsErr;
  }
  if (definition.if !== undefined) {
    if (!definition.if || typeof definition.if !== 'object' || !definition.if.arg) {
      return 'if requires an arg property.';
    }
    const ops = Object.keys(definition.if).filter((k) => k !== 'arg');
    if (ops.length !== 1 || !VALID_IF_OPERATORS.has(ops[0])) {
      return 'if requires exactly one operator: eq, neq, truthy, exists, or includes.';
    }
  }
  if (definition.validation !== undefined) {
    const v = definition.validation;
    if (!v || typeof v !== 'object' || Array.isArray(v)) {
      return 'validation must be an object.';
    }
    for (const k of Object.keys(v)) {
      if (!VALID_VALIDATION_KEYS.has(k)) {
        return `Unsupported validation key: "${k}".`;
      }
    }
    if (v.type !== undefined && !VALID_VALIDATION_TYPES.has(v.type)) {
      return 'validation.type must be url, email, or any.';
    }
    if (v.domain !== undefined && (typeof v.domain !== 'string' || !v.domain.trim())) {
      return 'validation.domain must be a non-empty string.';
    }
    if (v.allowRelative !== undefined && typeof v.allowRelative !== 'boolean') {
      return 'validation.allowRelative must be a boolean.';
    }
    if (v.required !== undefined && typeof v.required !== 'boolean') {
      return 'validation.required must be a boolean.';
    }
    if (v.itemField !== undefined) {
      if (definition.type !== 'array') {
        return 'validation.itemField is only valid when type is "array".';
      }
      if (typeof v.itemField !== 'string' || !v.itemField.trim()) {
        return 'validation.itemField must be a non-empty string.';
      }
    }
  }
  if (definition.divi !== undefined) {
    const d = definition.divi;
    if (!d || typeof d !== 'object' || Array.isArray(d)) {
      return 'divi must be an object.';
    }
    if (d.type !== undefined && (typeof d.type !== 'string' || !d.type.trim())) {
      return 'divi.type must be a non-empty string.';
    }
    if (d.group !== undefined && (typeof d.group !== 'string' || !d.group.trim())) {
      return 'divi.group must be a non-empty string.';
    }
    if (d.d4 !== undefined) {
      if (typeof d.d4 === 'string') {
        if (!d.d4.trim()) return 'divi.d4 must be a non-empty string.';
      } else if (Array.isArray(d.d4)) {
        if (d.d4.length === 0 || d.d4.some((item) => typeof item !== 'string' || !item.trim())) {
          return 'divi.d4 array must contain non-empty strings.';
        }
      } else if (d.d4 && typeof d.d4 === 'object') {
        for (const k of Object.keys(d.d4)) {
          if (!VALID_D4_OBJECT_KEYS.has(k)) {
            return `Unsupported divi.d4 key: "${k}".`;
          }
        }
        if (d.d4.name !== undefined && (typeof d.d4.name !== 'string' || !d.d4.name.trim())) {
          return 'divi.d4.name must be a non-empty string.';
        }
        if (
          d.d4.expand !== undefined &&
          (typeof d.d4.expand !== 'string' || !d.d4.expand.trim())
        ) {
          return 'divi.d4.expand must be a non-empty string.';
        }
      } else {
        return 'divi.d4 must be a string, string array, or { name, expand } object.';
      }
    }
  }
  return null;
}

export function registerAttributesMiddleware(app) {
  app.get('/__caweb/attributes', (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const componentDir = url.searchParams.get('componentDir') || '';
      if (!componentDir) {
        sendJson(res, 400, { error: 'componentDir query parameter is required.' });
        return;
      }

      const dir = path.resolve(componentDir);
      if (!isInsideAllowedRoot(dir)) {
        sendJson(res, 403, { error: 'Target directory must be under src/components or src/semantics.' });
        return;
      }

      sendJson(res, 200, {
        attributes: readJsonFile(path.join(dir, 'attributes.json')),
        defaults: readJsonFile(path.join(dir, 'default-attributes.json')),
      });
    } catch (err) {
      sendJson(res, 500, { error: err.message });
    }
  });

  app.post('/__caweb/attributes', async (req, res) => {
    try {
      const {
        componentDir,
        key,
        previousKey,
        rootAttrs,
        definition,
        defaultValue,
      } = await readBody(req);

      if (!componentDir) {
        sendJson(res, 400, { error: 'componentDir is required.' });
        return;
      }

      const dir = path.resolve(componentDir);
      if (!isInsideAllowedRoot(dir)) {
        sendJson(res, 403, { error: 'Target directory must be under src/components or src/semantics.' });
        return;
      }

      const attrsPath = path.join(dir, 'attributes.json');
      const defaultsPath = path.join(dir, 'default-attributes.json');
      const attrs = readJsonFile(attrsPath);
      const defaults = readJsonFile(defaultsPath);

      if (rootAttrs !== undefined) {
        if (rootAttrs === null) {
          delete attrs.attrs;
        } else {
          const rootErr = validateAttrsObject(rootAttrs, {
            root: true,
            attributeKeys: Object.keys(attrs).filter((key) => key !== 'attrs'),
          });
          if (rootErr) {
            sendJson(res, 400, { error: rootErr });
            return;
          }
          attrs.attrs = rootAttrs;
        }
        const reordered = reorderObjectKeys(attrs, [], { pinAttrsFirst: true });
        writeJsonFile(attrsPath, reordered);
        sendJson(res, 200, { ok: true, key: 'attrs', attributes: reordered, defaults });
        return;
      }

      if (typeof key !== 'string' || !key.trim() || key === 'attrs') {
        sendJson(res, 400, { error: 'A valid non-reserved attribute key is required.' });
        return;
      }

      const validationError = validateDefinition(definition);
      if (validationError) {
        sendJson(res, 400, { error: validationError });
        return;
      }

      if (previousKey && previousKey !== key) {
        if (Array.isArray(attrs.attrs?.classnames)) {
          attrs.attrs.classnames = attrs.attrs.classnames.map((rule) =>
            rule && typeof rule === 'object' && rule.attr === previousKey
              ? { ...rule, attr: key }
              : rule
          );
        }
        delete attrs[previousKey];
        delete defaults[previousKey];
      }

      attrs[key] = definition;
      defaults[key] = defaultValue;

      const { nextAttrs, nextDefaults } = sortAndRenumberAttributes(attrs, defaults);
      writeJsonFile(attrsPath, nextAttrs);
      writeJsonFile(defaultsPath, nextDefaults);

      sendJson(res, 200, { ok: true, key, attributes: nextAttrs, defaults: nextDefaults });
    } catch (err) {
      sendJson(res, 500, { error: err.message });
    }
  });

  app.put('/__caweb/attributes', async (req, res) => {
    try {
      const { componentDir, order } = await readBody(req);
      if (!componentDir || !Array.isArray(order)) {
        sendJson(res, 400, { error: 'componentDir and an order array are required.' });
        return;
      }

      const dir = path.resolve(componentDir);
      if (!isInsideAllowedRoot(dir)) {
        sendJson(res, 403, { error: 'Target directory must be under src/components or src/semantics.' });
        return;
      }

      const attrsPath = path.join(dir, 'attributes.json');
      const defaultsPath = path.join(dir, 'default-attributes.json');
      const reorderedAttrs = reorderObjectKeys(readJsonFile(attrsPath), order, {
        pinAttrsFirst: true,
      });
      const reorderedDefaults = reorderObjectKeys(readJsonFile(defaultsPath), order);
      const { nextAttrs, nextDefaults } = sortAndRenumberAttributes(
        reorderedAttrs,
        reorderedDefaults,
        { trustKeyOrder: true }
      );

      writeJsonFile(attrsPath, nextAttrs);
      writeJsonFile(defaultsPath, nextDefaults);

      sendJson(res, 200, { ok: true, attributes: nextAttrs, defaults: nextDefaults });
    } catch (err) {
      sendJson(res, 500, { error: err.message });
    }
  });

  app.delete('/__caweb/attributes', async (req, res) => {
    try {
      const { componentDir, key } = await readBody(req);
      if (!componentDir || !key) {
        sendJson(res, 400, { error: 'componentDir and key are required.' });
        return;
      }

      const dir = path.resolve(componentDir);
      if (!isInsideAllowedRoot(dir)) {
        sendJson(res, 403, { error: 'Target directory must be under src/components or src/semantics.' });
        return;
      }

      const attrsPath = path.join(dir, 'attributes.json');
      const defaultsPath = path.join(dir, 'default-attributes.json');
      const attrs = readJsonFile(attrsPath);
      const defaults = readJsonFile(defaultsPath);

      if (Array.isArray(attrs.attrs?.classnames) &&
          attrs.attrs.classnames.some((rule) => rule && typeof rule === 'object' && rule.attr === key)) {
        sendJson(res, 400, { error: `Remove root class rules referencing "${key}" before deleting it.` });
        return;
      }

      delete attrs[key];
      delete defaults[key];

      const { nextAttrs, nextDefaults } = sortAndRenumberAttributes(attrs, defaults, {
        trustKeyOrder: true,
      });
      writeJsonFile(attrsPath, nextAttrs);
      writeJsonFile(defaultsPath, nextDefaults);

      sendJson(res, 200, { ok: true, attributes: nextAttrs, defaults: nextDefaults });
    } catch (err) {
      sendJson(res, 500, { error: err.message });
    }
  });

  app.post('/__caweb/schema', (_req, res) => {
    execFile(
      process.execPath,
      [path.resolve('scripts/generate-attributes-schema.js')],
      (err, stdout, stderr) => {
        if (err) {
          sendJson(res, 500, { error: stderr || stdout || err.message });
          return;
        }
        sendJson(res, 200, { ok: true, output: stdout.trim() });
      }
    );
  });
}
