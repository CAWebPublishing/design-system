// .storybook/addons/attribute-builder/formModel.js
import builderConfig from './builder.json';

export const ROOT_ATTRS_KEY = '__root_attrs__';

export function getOrderedAttributeKeys(attributes = {}, order = []) {
  return [...new Set([...order, ...Object.keys(attributes)])]
    .filter((key) => typeof key === 'string' && key !== 'attrs' &&
      Object.prototype.hasOwnProperty.call(attributes, key));
}

export const KNOWN_KEYS = new Set([
  'label',
  'name',
  'type',
  'priority',
  'category',
  'description',
  'required',
  'control',
  'options',
  'labels',
  'attrs',
  'if',
  'validation',
  'divi',
]);

export function extractControlType(controlValue) {
  if (typeof controlValue === 'string') {
    const trimmed = controlValue.trim();
    if (trimmed.startsWith('{')) {
      try {
        return JSON.parse(trimmed)?.type || '';
      } catch {
        return '';
      }
    }
    return trimmed;
  }
  if (controlValue && typeof controlValue === 'object') {
    return controlValue.type || '';
  }
  return '';
}

export function resolveDiviTypeForControl(controlValue) {
  const controlType = extractControlType(controlValue);
  const target = builderConfig.controlToDiviType?.[controlType];
  if (!target) return null;

  const diviOptions = builderConfig.fields?.diviType?.options || [];
  const exists = diviOptions.some((opt) =>
    typeof opt === 'string' ? opt === target : opt?.value === target
  );

  return exists ? target : null;
}

export function isBooleanDefaultField(form) {
  return extractControlType(form.control) === 'boolean';
}

export function slugSegment(value = '') {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function guessDirFromTitle(title = '') {
  const parts = title.split('/').map(slugSegment).filter(Boolean);
  if (parts[0] === 'components' && parts[1]) {
    return `src/components/${parts[1]}`;
  }
  if (parts[0] === 'semantics' && parts.length >= 2) {
    return `src/semantics/${parts.slice(1).join('/')}`;
  }
  return builderConfig.panel?.defaultDir || 'src/components/example';
}

export function parseSmartValue(raw) {
  const trimmed = raw.trim();
  if (trimmed === '') return '';
  if (
    trimmed === 'true' ||
    trimmed === 'false' ||
    trimmed === 'null' ||
    /^-?\d+(\.\d+)?$/.test(trimmed) ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[') ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return raw;
    }
  }
  return raw;
}

export function formatSmartValue(value) {
  if (value === undefined) return '';
  if (typeof value === 'string') return value;
  return JSON.stringify(value, null, 2);
}

export function formatClassnames(value) {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    return value.some((item) => typeof item !== 'string')
      ? JSON.stringify(value, null, 2)
      : value.join('\n');
  }
  return '';
}

export function parseAttrsFields(classnamesText, idText, styleText, labelPrefix = 'attrs') {
  const out = {};
  const text = classnamesText.trim();
  if (/^\[\s*[\{"\]]/.test(text)) {
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) {
      throw new Error(`${labelPrefix}.classnames must be a JSON array.`);
    }
    out.classnames = parsed;
  } else {
    const lines = classnamesText.split('\n').map((line) => line.trim()).filter(Boolean);
    if (lines.length === 1) out.classnames = lines[0];
    else if (lines.length > 1) out.classnames = lines;
  }

  if (idText.trim() !== '') {
    out.id = idText.trim();
  }

  if (styleText.trim() !== '') {
    const parsedStyle = JSON.parse(styleText);
    if (!parsedStyle || typeof parsedStyle !== 'object' || Array.isArray(parsedStyle)) {
      throw new Error(`${labelPrefix}.style must be a valid JSON object.`);
    }
    out.style = parsedStyle;
  }

  return Object.keys(out).length > 0 ? out : null;
}

export function createEmptyForm(
  defaultCategory = builderConfig.panel?.defaultCategory || 'General',
  defaultPriority = ''
) {
  const f = builderConfig.fields || {};
  return {
    key: '',
    label: '',
    type: f.type?.default ?? 'string',
    priority:
      defaultPriority !== '' && defaultPriority !== null && defaultPriority !== undefined
        ? String(defaultPriority)
        : '',
    category: defaultCategory,
    description: '',
    attrRequired: false,
    control: f.control?.default ?? '',
    defaultValueText: '',
    optionsText: '',
    labelsText: '',
    attrsClassnamesText: '',
    attrsId: '',
    attrsStyleText: '',
    ifArg: '',
    ifOperator: f.ifOperator?.default ?? 'eq',
    ifValueText: '',
    validationType: f.validationType?.default ?? '',
    validationDomain: '',
    allowRelative: false,
    required: false,
    itemField: '',
    diviType: f.diviType?.default ?? '',
    diviGroup: '',
    diviD4Name: '',
    diviD4Expand: '',
    extraDiviFields: {},
    extraFields: {},
  };
}

export function createNewAttributeForm(defaultCategory, attributes = {}) {
  const priority = String(Object.keys(attributes).filter((key) => key !== 'attrs').length + 1);
  return createEmptyForm(defaultCategory, priority);
}

export function rootAttrsToForm(rootAttrs, defaultCategory) {
  const base = createEmptyForm(defaultCategory);
  const a = rootAttrs && typeof rootAttrs === 'object' ? rootAttrs : {};
  return {
    ...base,
    key: ROOT_ATTRS_KEY,
    label: 'Root HTML Attributes',
    attrsClassnamesText: formatClassnames(a.classnames),
    attrsId: typeof a.id === 'string' ? a.id : '',
    attrsStyleText: a.style ? JSON.stringify(a.style, null, 2) : '',
  };
}

export function formToRootAttrs(form) {
  return parseAttrsFields(
    form.attrsClassnamesText,
    form.attrsId,
    form.attrsStyleText,
    'attrs'
  );
}

export function attributeToForm(attrKey, def, defaultValue) {
  const f = builderConfig.fields || {};
  const op =
    def.if && typeof def.if === 'object'
      ? Object.keys(def.if).find((k) => k !== 'arg') || f.ifOperator?.default || 'eq'
      : f.ifOperator?.default || 'eq';
  const v = def.validation || {};
  const d = def.divi && typeof def.divi === 'object' ? def.divi : {};
  const a = def.attrs && typeof def.attrs === 'object' ? def.attrs : {};

  let diviD4Name = '';
  let diviD4Expand = '';
  if (typeof d.d4 === 'string') {
    diviD4Name = d.d4;
  } else if (Array.isArray(d.d4)) {
    diviD4Name = d.d4.join(', ');
  } else if (d.d4 && typeof d.d4 === 'object') {
    diviD4Name = d.d4.name || '';
    diviD4Expand = d.d4.expand || '';
  }

  const extraDiviFields = {};
  for (const [k, val] of Object.entries(d)) {
    if (k !== 'type' && k !== 'group' && k !== 'd4') {
      extraDiviFields[k] = val;
    }
  }

  const extraFields = {};
  for (const [k, val] of Object.entries(def)) {
    if (!KNOWN_KEYS.has(k)) {
      extraFields[k] = val;
    }
  }

  const rawLabels =
    (def.control && typeof def.control === 'object' && def.control.labels) ||
    def.labels;

  const controlValue =
    typeof def.control === 'string'
      ? def.control
      : def.control === false
        ? 'false'
        : def.control && typeof def.control === 'object'
          ? def.control.type || JSON.stringify(def.control)
          : f.control?.default ?? '';

  return {
    key: attrKey,
    label: def.label || def.name || '',
    type: def.type || f.type?.default || 'string',
    priority: def.priority !== undefined ? String(def.priority) : '',
    category: def.category || '',
    description: def.description || '',
    attrRequired: Boolean(def.required),
    control: controlValue,
    defaultValueText: formatSmartValue(defaultValue),
    optionsText: Array.isArray(def.options)
      ? def.options
          .map((opt) => (typeof opt === 'string' ? opt : JSON.stringify(opt)))
          .join('\n')
      : '',
    labelsText:
      rawLabels && typeof rawLabels === 'object'
        ? Object.entries(rawLabels)
            .map(([k, val]) => `${k}: ${val}`)
            .join('\n')
        : '',
    attrsClassnamesText: formatClassnames(a.classnames),
    attrsId: typeof a.id === 'string' ? a.id : '',
    attrsStyleText: a.style ? JSON.stringify(a.style, null, 2) : '',
    ifArg: def.if?.arg || '',
    ifOperator: op,
    ifValueText: def.if ? formatSmartValue(def.if[op]) : '',
    validationType: v.type || '',
    validationDomain: v.domain || '',
    allowRelative: Boolean(v.allowRelative),
    required: Boolean(v.required),
    itemField: v.itemField || '',
    diviType: typeof d.type === 'string' ? d.type : '',
    diviGroup: typeof d.group === 'string' ? d.group : '',
    diviD4Name,
    diviD4Expand,
    extraDiviFields,
    extraFields,
  };
}

function parseDefaultForType(type, raw, controlValue) {
  if (extractControlType(controlValue) === 'boolean') {
    return String(raw).trim().toLowerCase() === 'true';
  }
  if (type === 'boolean') {
    const trimmed = String(raw).trim().toLowerCase();
    if (trimmed === 'true') return true;
    if (trimmed === 'false') return false;
    throw new Error('Default value for boolean must be "true" or "false".');
  }
  if (type === 'number') {
    return raw.trim() === '' ? 0 : Number(raw);
  }
  if (type === 'array') {
    if (!raw.trim()) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error('Default value for array must be a valid JSON array.');
    }
    return parsed;
  }
  if (type === 'object') {
    if (!raw.trim()) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Default value for object must be a valid JSON object.');
    }
    return parsed;
  }
  return raw;
}

export function formToPayload(form) {
  const definition = {
    ...form.extraFields,
    label: form.label.trim(),
    type: form.type,
  };

  if (form.priority.trim() !== '') definition.priority = Number(form.priority);
  if (form.category.trim() !== '') definition.category = form.category.trim();
  if (form.description.trim() !== '') definition.description = form.description.trim();
  if (form.attrRequired) definition.required = true;

  let parsedControl;
  if (form.control.trim() !== '') {
    const rawCtrl = form.control.trim();
    if (rawCtrl === 'false') {
      parsedControl = false;
    } else if (rawCtrl.startsWith('{')) {
      parsedControl = JSON.parse(rawCtrl);
    } else {
      parsedControl = rawCtrl;
    }
  }

  const optionLines = form.optionsText
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (optionLines.length > 0) {
    definition.options = optionLines.map(parseSmartValue);
  }

  const labelLines = form.labelsText
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  let labelsMap = null;
  if (labelLines.length > 0) {
    if (!definition.options) {
      throw new Error('labels requires at least one entry in options.');
    }
    labelsMap = {};
    for (const line of labelLines) {
      const sep = line.indexOf(':');
      if (sep === -1) {
        throw new Error(`Label line "${line}" must use "value: Display Label" format.`);
      }
      labelsMap[line.slice(0, sep).trim()] = line.slice(sep + 1).trim();
    }
  }

  if (labelsMap && parsedControl !== false) {
    definition.control =
      parsedControl && typeof parsedControl === 'object'
        ? { ...parsedControl, labels: labelsMap }
        : { ...(parsedControl ? { type: parsedControl } : {}), labels: labelsMap };
  } else if (parsedControl !== undefined) {
    definition.control = parsedControl;
  }

  const attrAttrs = parseAttrsFields(
    form.attrsClassnamesText,
    form.attrsId,
    form.attrsStyleText
  );
  if (attrAttrs) {
    definition.attrs = attrAttrs;
  }

  if (form.ifArg.trim() !== '') {
    const condValue =
      form.ifOperator === 'truthy' || form.ifOperator === 'exists'
        ? form.ifValueText.trim() !== 'false'
        : parseSmartValue(form.ifValueText);
    definition.if = {
      arg: form.ifArg.trim(),
      [form.ifOperator]: condValue,
    };
  }

  const validation = {};
  if (form.validationType) validation.type = form.validationType;
  if (form.validationDomain.trim()) validation.domain = form.validationDomain.trim();
  if (form.allowRelative) validation.allowRelative = true;
  if (form.required) validation.required = true;
  if (form.type === 'array' && form.itemField.trim()) {
    validation.itemField = form.itemField.trim();
  }
  if (Object.keys(validation).length > 0) {
    definition.validation = validation;
  }

  const divi = { ...form.extraDiviFields };
  if (form.diviType.trim()) divi.type = form.diviType.trim();
  if (form.diviGroup.trim()) divi.group = form.diviGroup.trim();
  const d4Names = form.diviD4Name
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const d4Expand = form.diviD4Expand.trim();
  if (d4Expand) {
    divi.d4 = {
      ...(d4Names[0] ? { name: d4Names[0] } : {}),
      expand: d4Expand,
    };
  } else if (d4Names.length > 1) {
    divi.d4 = d4Names;
  } else if (d4Names.length === 1) {
    divi.d4 = d4Names[0];
  }
  if (Object.keys(divi).length > 0) {
    definition.divi = divi;
  }

  return {
    key: form.key.trim(),
    definition,
    defaultValue: parseDefaultForType(form.type, form.defaultValueText, form.control),
  };
}
