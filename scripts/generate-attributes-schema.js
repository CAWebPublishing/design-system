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
const ALLOWED_ATTRS_KEYS = new Set(['classnames', 'id', 'style']);
const ALLOWED_CLASSNAME_RULE_KEYS = new Set(['when', 'notWhen', 'template', 'class']);
const ALLOWED_VALIDATION_KEYS = new Set([
  'type',
  'domain',
  'allowRelative',
  'required',
  'itemField',
]);
const ALLOWED_D4_OBJECT_KEYS = new Set(['name', 'aliases', 'expand']);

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

const validateAttrsObject = (attrs, contextLabel, errors) => {
  if (!attrs || typeof attrs !== 'object' || Array.isArray(attrs)) {
    errors.push(`${contextLabel}: "attrs" must be an object`);
    return;
  }

  for (const prop of Object.keys(attrs)) {
    if (!ALLOWED_ATTRS_KEYS.has(prop)) {
      errors.push(`${contextLabel}: Unknown "attrs.${prop}" property (allowed: classnames, id, style)`);
    }
  }

  if (attrs.classnames !== undefined) {
    if (typeof attrs.classnames === 'string') {
      if (!attrs.classnames.trim()) {
        errors.push(`${contextLabel}: "attrs.classnames" string must be non-empty`);
      }
    } else if (Array.isArray(attrs.classnames)) {
      attrs.classnames.forEach((item, idx) => {
        if (typeof item === 'string') {
          if (!item.trim()) {
            errors.push(`${contextLabel}: "attrs.classnames[${idx}]" must be non-empty`);
          }
        } else if (item && typeof item === 'object' && !Array.isArray(item)) {
          for (const ruleKey of Object.keys(item)) {
            if (!ALLOWED_CLASSNAME_RULE_KEYS.has(ruleKey)) {
              errors.push(
                `${contextLabel}: Unknown "attrs.classnames[${idx}].${ruleKey}" property`
              );
            }
          }
          const hasCondition = item.when !== undefined || item.notWhen !== undefined;
          const hasOutput =
            (typeof item.template === 'string' && item.template.trim().length > 0) ||
            (typeof item.class === 'string' && item.class.trim().length > 0);
          if (!hasCondition || !hasOutput) {
            errors.push(
              `${contextLabel}: "attrs.classnames[${idx}]" rule requires when/notWhen and template/class`
            );
          }
        } else {
          errors.push(
            `${contextLabel}: "attrs.classnames[${idx}]" must be a string or rule object`
          );
        }
      });
    } else {
      errors.push(`${contextLabel}: "attrs.classnames" must be a string or array`);
    }
  }

  if (attrs.id !== undefined && typeof attrs.id !== 'string') {
    errors.push(`${contextLabel}: "attrs.id" must be a string`);
  }

  if (
    attrs.style !== undefined &&
    (!attrs.style || typeof attrs.style !== 'object' || Array.isArray(attrs.style))
  ) {
    errors.push(`${contextLabel}: "attrs.style" must be an object`);
  }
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

  if (data.attrs !== undefined) {
    validateAttrsObject(data.attrs, `${rel} -> root`, errors);
  }

  for (const [key, config] of Object.entries(data)) {
    if (key === 'attrs') {
      continue;
    }

    if (!config || typeof config !== 'object' || Array.isArray(config)) {
      errors.push(`${rel} -> "${key}": Attribute entry must be an object`);
      continue;
    }

    const displayLabel = config.label ?? config.name;
    if (typeof displayLabel !== 'string' || !displayLabel.trim()) {
      errors.push(`${rel} -> "${key}": Missing or empty required "label" (or "name")`);
    }

    if (config.type !== undefined && !VALID_TYPES.includes(config.type)) {
      errors.push(
        `${rel} -> "${key}": Invalid "type" (expected one of ${VALID_TYPES.join(', ')})`
      );
    }

    if (config.labels !== undefined && !Array.isArray(config.options)) {
      errors.push(`${rel} -> "${key}": "labels" requires "options" array`);
    }

    if (config.attrs !== undefined) {
      validateAttrsObject(config.attrs, `${rel} -> "${key}"`, errors);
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

    if (config.divi !== undefined) {
      const divi = config.divi;
      if (!divi || typeof divi !== 'object' || Array.isArray(divi)) {
        errors.push(`${rel} -> "${key}": "divi" must be an object`);
      } else {
        if (divi.type !== undefined && (typeof divi.type !== 'string' || !divi.type.trim())) {
          errors.push(`${rel} -> "${key}": "divi.type" must be a non-empty string`);
        }
        if (divi.group !== undefined && (typeof divi.group !== 'string' || !divi.group.trim())) {
          errors.push(`${rel} -> "${key}": "divi.group" must be a non-empty string`);
        }
        if (divi.d4 !== undefined) {
          if (typeof divi.d4 === 'string') {
            if (!divi.d4.trim()) {
              errors.push(`${rel} -> "${key}": "divi.d4" must be a non-empty string`);
            }
          } else if (Array.isArray(divi.d4)) {
            if (
              divi.d4.length === 0 ||
              divi.d4.some((item) => typeof item !== 'string' || !item.trim())
            ) {
              errors.push(`${rel} -> "${key}": "divi.d4" array must contain non-empty strings`);
            }
          } else if (divi.d4 && typeof divi.d4 === 'object') {
            for (const prop of Object.keys(divi.d4)) {
              if (!ALLOWED_D4_OBJECT_KEYS.has(prop)) {
                errors.push(`${rel} -> "${key}": Unknown "divi.d4.${prop}" property`);
              }
            }
            if (
              divi.d4.name !== undefined &&
              (typeof divi.d4.name !== 'string' || !divi.d4.name.trim())
            ) {
              errors.push(`${rel} -> "${key}": "divi.d4.name" must be a non-empty string`);
            }
            if (
              divi.d4.aliases !== undefined &&
              (!Array.isArray(divi.d4.aliases) ||
                divi.d4.aliases.some((item) => typeof item !== 'string' || !item.trim()))
            ) {
              errors.push(
                `${rel} -> "${key}": "divi.d4.aliases" must be an array of non-empty strings`
              );
            }
            if (
              divi.d4.expand !== undefined &&
              (typeof divi.d4.expand !== 'string' || !divi.d4.expand.trim())
            ) {
              errors.push(`${rel} -> "${key}": "divi.d4.expand" must be a non-empty string`);
            }
          } else {
            errors.push(
              `${rel} -> "${key}": "divi.d4" must be a string, string array, or object`
            );
          }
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

const buildAttrsSchema = () => ({
  type: 'object',
  properties: {
    classnames: {
      oneOf: [
        { type: 'string', minLength: 1 },
        {
          type: 'array',
          items: {
            oneOf: [
              { type: 'string', minLength: 1 },
              {
                type: 'object',
                properties: {
                  when: {},
                  notWhen: {},
                  template: { type: 'string', minLength: 1 },
                  class: { type: 'string', minLength: 1 },
                },
                anyOf: [{ required: ['when'] }, { required: ['notWhen'] }],
                oneOf: [{ required: ['template'] }, { required: ['class'] }],
                additionalProperties: false,
              },
            ],
          },
        },
      ],
    },
    id: { type: 'string' },
    style: {
      type: 'object',
      additionalProperties: true,
    },
  },
  additionalProperties: false,
});

const buildSchema = () => ({
  $schema: 'https://json-schema.org',
  title: 'CAWebPublishing Component Attributes',
  type: 'object',
  properties: {
    attrs: buildAttrsSchema(),
  },
  additionalProperties: {
    type: 'object',
    anyOf: [{ required: ['label'] }, { required: ['name'] }],
    properties: {
      label: { type: 'string', minLength: 1 },
      name: { type: 'string', minLength: 1 },
      type: { type: 'string', enum: VALID_TYPES },
      priority: { type: 'number', minimum: 1 },
      category: { type: 'string' },
      description: { type: 'string' },
      required: { type: 'boolean' },
      control: {
        oneOf: [
          { type: 'string', minLength: 1 },
          { const: false },
          {
            type: 'object',
            properties: {
              type: { type: 'string', minLength: 1 },
              accept: { type: 'string' },
              labels: {
                type: 'object',
                additionalProperties: { type: 'string' },
              },
              max: { type: 'number' },
              min: { type: 'number' },
              presetColors: {
                type: 'array',
                items: { type: 'string' },
              },
              step: { type: 'number' },
            },
            additionalProperties: false,
          },
        ],
      },
      options: { type: 'array' },
      labels: {
        type: 'object',
        additionalProperties: { type: 'string' },
      },
      attrs: buildAttrsSchema(),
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
      divi: {
        type: 'object',
        properties: {
          type: { type: 'string', minLength: 1 },
          group: { type: 'string', minLength: 1 },
          d4: {
            oneOf: [
              { type: 'string', minLength: 1 },
              {
                type: 'array',
                minItems: 1,
                items: { type: 'string', minLength: 1 },
              },
              {
                type: 'object',
                properties: {
                  name: { type: 'string', minLength: 1 },
                  aliases: {
                    type: 'array',
                    items: { type: 'string', minLength: 1 },
                  },
                  expand: { type: 'string', minLength: 1 },
                },
                additionalProperties: false,
              },
            ],
          },
        },
        additionalProperties: true,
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
