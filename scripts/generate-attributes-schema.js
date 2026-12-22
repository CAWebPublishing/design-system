// scripts/generate-attributes-schema.js
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SCAN_DIRS = ['src/components', 'src/semantics'];
const SCHEMA_PATH = path.join(ROOT, 'schemas', 'attributes.schema.json');
const CHECK_ONLY = process.argv.includes('--check');

const VALID_TYPES = ['string', 'number', 'boolean', 'array', 'object'];
const VALID_VALIDATION_TYPES = ['url', 'email', 'any'];
const VALID_IF_OPS = ['eq', 'neq', 'truthy', 'exists', 'includes'];
const ALLOWED_VALIDATION_KEYS = new Set([
  'type',
  'domain',
  'allowRelative',
  'required',
  'itemField',
]);

const findAttributeFiles = (dir) => {
  if (!fs.existsSync(dir)) {
    return [];
  }

  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findAttributeFiles(fullPath));
    } else if (entry.isFile() && entry.name === 'attributes.json') {
      results.push(fullPath);
    }
  }
  return results.sort();
};

const validateAttributesFile = (filePath) => {
  const rel = path.relative(ROOT, filePath);
  const errors = [];
  let data;

  try {
    data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    return [`${rel}: Invalid JSON (${err.message})`];
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return [`${rel}: Root value must be an object`];
  }

  for (const [key, config] of Object.entries(data)) {
    if (!config || typeof config !== 'object' || Array.isArray(config)) {
      errors.push(`${rel} -> "${key}": Attribute entry must be an object`);
      continue;
    }

    if (typeof config.label !== 'string' || !config.label.trim()) {
      errors.push(`${rel} -> "${key}": Missing or empty required "label"`);
    }

    if (!VALID_TYPES.includes(config.type)) {
      errors.push(
        `${rel} -> "${key}": Invalid or missing "type" (expected one of ${VALID_TYPES.join(', ')})`
      );
    }

    if (config.labels !== undefined && !Array.isArray(config.options)) {
      errors.push(`${rel} -> "${key}": "labels" requires "options" array`);
    }

    if (config.if !== undefined) {
      if (!config.if || typeof config.if !== 'object' || Array.isArray(config.if)) {
        errors.push(`${rel} -> "${key}": "if" must be an object`);
      } else {
        if (typeof config.if.arg !== 'string' || !config.if.arg.trim()) {
          errors.push(`${rel} -> "${key}": "if.arg" must be a non-empty string`);
        }
        const ops = Object.keys(config.if).filter((k) => k !== 'arg');
        if (ops.length !== 1 || !VALID_IF_OPS.includes(ops[0])) {
          errors.push(
            `${rel} -> "${key}": "if" must specify exactly one operator from ${VALID_IF_OPS.join(', ')}`
          );
        }
      }
    }

    if (config.validation !== undefined) {
      const val = config.validation;
      if (!val || typeof val !== 'object' || Array.isArray(val)) {
        errors.push(`${rel} -> "${key}": "validation" must be an object`);
        continue;
      }

      for (const prop of Object.keys(val)) {
        if (!ALLOWED_VALIDATION_KEYS.has(prop)) {
          errors.push(`${rel} -> "${key}": Unknown "validation.${prop}" property`);
        }
      }

      if (val.type !== undefined && !VALID_VALIDATION_TYPES.includes(val.type)) {
        errors.push(
          `${rel} -> "${key}": "validation.type" must be one of ${VALID_VALIDATION_TYPES.join(', ')}`
        );
      }

      if (val.domain !== undefined && (typeof val.domain !== 'string' || !val.domain.trim())) {
        errors.push(`${rel} -> "${key}": "validation.domain" must be a non-empty string`);
      }

      if (val.allowRelative !== undefined && typeof val.allowRelative !== 'boolean') {
        errors.push(`${rel} -> "${key}": "validation.allowRelative" must be a boolean`);
      }

      if (val.required !== undefined && typeof val.required !== 'boolean') {
        errors.push(`${rel} -> "${key}": "validation.required" must be a boolean`);
      }

      if (val.itemField !== undefined) {
        if (config.type !== 'array') {
          errors.push(
            `${rel} -> "${key}": "validation.itemField" is only valid when type is "array"`
          );
        } else if (typeof val.itemField !== 'string' || !val.itemField.trim()) {
          errors.push(
            `${rel} -> "${key}": "validation.itemField" must be a non-empty string`
          );
        }
      }
    }
  }

  return errors;
};

const buildSchema = () => ({
  $schema: 'https://json-schema.org',
  title: 'CAWebPublishing Component Attributes',
  type: 'object',
  additionalProperties: {
    type: 'object',
    required: ['label', 'type'],
    properties: {
      label: { type: 'string', minLength: 1 },
      type: { type: 'string', enum: VALID_TYPES },
      priority: { type: 'number', minimum: 1 },
      category: { type: 'string' },
      description: { type: 'string' },
      required: { type: 'boolean' },
      control: { type: 'string' },
      options: { type: 'array' },
      labels: {
        type: 'object',
        additionalProperties: { type: 'string' },
      },
      if: {
        type: 'object',
        required: ['arg'],
        properties: {
          arg: { type: 'string', minLength: 1 },
          eq: {},
          neq: {},
          truthy: { type: 'boolean' },
          exists: { type: 'boolean' },
          includes: {},
        },
        minProperties: 2,
        maxProperties: 2,
        additionalProperties: false,
      },
      validation: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: VALID_VALIDATION_TYPES },
          domain: { type: 'string', minLength: 1 },
          allowRelative: { type: 'boolean' },
          required: { type: 'boolean' },
          itemField: { type: 'string', minLength: 1 },
        },
        additionalProperties: false,
      },
    },
    dependentRequired: {
      labels: ['options'],
    },
    if: {
      required: ['validation'],
      properties: {
        validation: { required: ['itemField'] },
      },
    },
    then: {
      properties: {
        type: { const: 'array' },
      },
    },
    additionalProperties: false,
  },
});

const files = SCAN_DIRS.flatMap((dir) => findAttributeFiles(path.join(ROOT, dir)));
const validationErrors = files.flatMap(validateAttributesFile);
const schemaText = `${JSON.stringify(buildSchema(), null, 2)}\n`;

if (CHECK_ONLY) {
  const existing = fs.existsSync(SCHEMA_PATH)
    ? fs.readFileSync(SCHEMA_PATH, 'utf8')
    : null;

  if (existing !== schemaText) {
    validationErrors.push(
      'schemas/attributes.schema.json is out of date. Run `npm run schema:attributes`.'
    );
  }

  if (validationErrors.length > 0) {
    console.error(validationErrors.join('\n'));
    process.exit(1);
  }

  console.log(`Validated ${files.length} attributes.json file(s) and schema.`);
} else {
  fs.mkdirSync(path.dirname(SCHEMA_PATH), { recursive: true });
  fs.writeFileSync(SCHEMA_PATH, schemaText, 'utf8');

  if (validationErrors.length > 0) {
    console.error(validationErrors.join('\n'));
    process.exit(1);
  }

  console.log(`Wrote schemas/attributes.schema.json and validated ${files.length} file(s).`);
}
