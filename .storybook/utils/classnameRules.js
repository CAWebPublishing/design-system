const RULE_KEYS = new Set(['attr', 'when', 'notWhen', 'class', 'template']);
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

export function validateClassnames(classnames, { root = false } = {}) {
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
    if (!root && has(rule, 'attr')) {
      return `classnames[${index}].attr is only supported on root rules.`;
    }
    if (!has(rule, 'when') && !has(rule, 'notWhen')) {
      return `classnames[${index}] requires when or notWhen.`;
    }
    for (const key of ['when', 'notWhen']) {
      if (has(rule, key) && !['string', 'number', 'boolean'].includes(typeof rule[key])) {
        return `classnames[${index}].${key} must be a string, number, or boolean.`;
      }
    }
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

export function evaluateClassnames(classnames, values = {}, attributeKey = null) {
  const rules = Array.isArray(classnames) ? classnames : classnames ? [classnames] : [];
  return rules.flatMap((rule) => {
    if (typeof rule === 'string') return rule.trim() ? [rule.trim()] : [];
    const value = values[attributeKey ?? rule.attr];
    if (value === undefined || value === null ||
        (has(rule, 'when') && value !== rule.when) ||
        (has(rule, 'notWhen') && value === rule.notWhen)) return [];
    const output = rule.class ?? rule.template;
    return [output.replaceAll('{{value}}', String(value))];
  });
}

export function collectClassnameExpressions(classnames, attributeKey = null) {
  const rules = Array.isArray(classnames) ? classnames : classnames ? [classnames] : [];
  return rules.map((rule) => {
    if (typeof rule === 'string') return JSON.stringify(rule.trim());
    const value = `values[${JSON.stringify(attributeKey ?? rule.attr)}]`;
    const conditions = [`${value} != null`];
    if (has(rule, 'when')) conditions.push(`${value} === ${JSON.stringify(rule.when)}`);
    if (has(rule, 'notWhen')) conditions.push(`${value} !== ${JSON.stringify(rule.notWhen)}`);
    const output = `${JSON.stringify(rule.class ?? rule.template)}.replaceAll('{{value}}', String(${value}))`;
    return `(${conditions.join(' && ')} ? ${output} : '')`;
  });
}
