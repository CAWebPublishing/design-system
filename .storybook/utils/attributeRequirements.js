export function validateAttributeRequirements(key, definition) {
  const errors = [];
  if (typeof key !== 'string' || !key.trim() || key === 'attrs') {
    errors.push('A valid non-reserved attribute key is required.');
  }
  if (!definition || typeof definition !== 'object' || Array.isArray(definition)) {
    errors.push('Attribute definition must be an object.');
    return errors;
  }
  if (typeof definition.label !== 'string' || !definition.label.trim()) {
    errors.push('label must be a non-empty string.');
  }
  if (typeof definition.description !== 'string' || !definition.description.trim()) {
    errors.push('description must be a non-empty string.');
  }
  return errors;
}
