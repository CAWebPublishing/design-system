import { interpolateWithArgs, interpolatedTextExpression } from './interpolation.js';

const RULE_KEYS = new Set(['attr', 'when', 'notWhen', 'class', 'template']);
const VISIBILITY_KEYS = new Set(['attr', 'when', 'notWhen']);
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

function validateConditions(rule, label) {
  if (!has(rule, 'when') && !has(rule, 'notWhen')) {
    return `${label} requires when or notWhen.`;
  }
  for (const key of ['when', 'notWhen']) {
    if (has(rule, key) && !['string', 'number', 'boolean'].includes(typeof rule[key])) {
      return `${label}.${key} must be a string, number, or boolean.`;
    }
    if (typeof rule[key] === 'number' && !Number.isFinite(rule[key])) {
      return `${label}.${key} must be a finite number.`;
    }
  }
  return null;
}

export function validateVisibilityRule(rule, attributeKeys) {
  if (rule === undefined) return null;
  if (!rule || typeof rule !== 'object' || Array.isArray(rule)) {
    return 'visibility must be a rule object.';
  }
  if (Object.keys(rule).some((key) => !VISIBILITY_KEYS.has(key))) {
    return 'visibility contains an unsupported rule property.';
  }
  if (typeof rule.attr !== 'string' || !rule.attr.trim()) {
    return 'visibility.attr must identify the controlling attribute.';
  }
  if (attributeKeys && !attributeKeys.includes(rule.attr)) {
    return `Unknown visibility attribute "${rule.attr}".`;
  }
  return validateConditions(rule, 'visibility');
}

export function matchesCondition(rule, values = {}, attributeKey = null) {
  const value = values[rule.attr ?? attributeKey];
  return value !== undefined && value !== null &&
    (!has(rule, 'when') || value === rule.when) &&
    (!has(rule, 'notWhen') || value !== rule.notWhen);
}

export function conditionExpression(rule, attributeKey = null) {
  const value = `values[${JSON.stringify(rule.attr ?? attributeKey)}]`;
  const conditions = [`${value} != null`];
  if (has(rule, 'when')) conditions.push(`${value} === ${JSON.stringify(rule.when)}`);
  if (has(rule, 'notWhen')) conditions.push(`${value} !== ${JSON.stringify(rule.notWhen)}`);
  return conditions.join(' && ');
}

export function validateClassnames(classnames, { root = false, allowAttr = false } = {}) {
  if (typeof classnames === 'string') {
    return classnames.trim() ? null : 'classnames must not be empty.';
  }
  if (!Array.isArray(classnames)) {
    return 'classnames must be a string or an array.';
  }

  for (const [index, rule] of classnames.entries()) {
    if (typeof rule === 'string' && rule.trim()) continue;
    if (!rule || typeof rule !== 'object' || Array.isArray(rule)) {
      return `classnames[${index}] must be a non-empty string or a rule object.`;
    }
    if (Object.keys(rule).some((key) => !RULE_KEYS.has(key))) {
      return `classnames[${index}] contains an unsupported rule property.`;
    }
    if (root && (typeof rule.attr !== 'string' || !rule.attr.trim())) {
      return `classnames[${index}].attr must identify the controlling attribute.`;
    }
    if (!root && !allowAttr && has(rule, 'attr')) {
      return `classnames[${index}].attr is only supported on root rules.`;
    }
    if (allowAttr && has(rule, 'attr') && (typeof rule.attr !== 'string' || !rule.attr.trim())) {
      return `classnames[${index}].attr must identify the controlling attribute.`;
    }
    const conditionError = validateConditions(rule, `classnames[${index}]`);
    if (conditionError) return conditionError;
    if (has(rule, 'class') === has(rule, 'template')) {
      return `classnames[${index}] requires either class or template.`;
    }
    const output = rule.class ?? rule.template;
    if (typeof output !== 'string' || !output.trim()) {
      return `classnames[${index}] must have a non-empty class or template.`;
    }
  }
  return null;
}

export function validateElementClassnames(classnames, classBind, bind, attributeKeys) {
  const error = validateClassnames(classnames, { allowAttr: true });
  if (error) return error;
  const classKey = typeof classBind === 'string' ? classBind.trim() : '';
  const bindKey = typeof bind === 'string' ? bind.trim() : '';
  if (Array.isArray(classnames) && classnames.some((rule) => typeof rule === 'object')) {
    for (const rule of classnames) {
      if (typeof rule === 'string') continue;
      const key = rule.attr?.trim() || classKey || bindKey;
      if (!key) return 'Conditional classnames require a class rule attribute or a content binding.';
      if (attributeKeys && !attributeKeys.includes(key)) {
        return `Unknown class rule attribute "${key}".`;
      }
    }
  }
  return null;
}

export function evaluateClassnames(classnames, values = {}, attributeKey = null, { interpolateStatic = false } = {}) {
  const rules = Array.isArray(classnames) ? classnames : classnames ? [classnames] : [];
  return rules.flatMap((rule) => {
    if (typeof rule === 'string') {
      const value = interpolateStatic ? interpolateWithArgs(rule.trim(), values) : rule.trim();
      return value ? [value] : [];
    }
    const value = values[rule.attr ?? attributeKey];
    if (!matchesCondition(rule, values, attributeKey)) return [];
    const output = rule.class ?? rule.template;
    return [output.replaceAll('{{value}}', String(value))];
  });
}

export function collectClassnameExpressions(classnames, attributeKey = null, { interpolateStatic = false } = {}) {
  const rules = Array.isArray(classnames) ? classnames : classnames ? [classnames] : [];
  return rules.map((rule) => {
    if (typeof rule === 'string') {
      const text = rule.trim();
      return (interpolateStatic && interpolatedTextExpression(text)) || JSON.stringify(text);
    }
    const value = `values[${JSON.stringify(rule.attr ?? attributeKey)}]`;
    const output = `${JSON.stringify(rule.class ?? rule.template)}.replaceAll('{{value}}', String(${value}))`;
    return `(${conditionExpression(rule, attributeKey)} ? ${output} : '')`;
  });
}
