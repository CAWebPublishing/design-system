export const INTERPOLATION_RE = /\{\{\s*([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\}\}/g;

export function interpolateWithArgs(rawVal, args = {}) {
  const str = String(rawVal ?? '');
  return str.replace(INTERPOLATION_RE, (_, key) =>
    args && args[key] !== undefined && args[key] !== null ? String(args[key]) : ''
  );
}

export function interpolatedTextExpression(text) {
  if (!text.match(INTERPOLATION_RE)) return null;
  // Escape literal template syntax before inserting expressions for placeholders.
  const escaped = text
    .replace(/\\/g, '\\\\')
    .replace(/`/g, '\\`')
    .replace(/\$\{/g, '\\${')
    .replace(INTERPOLATION_RE, (_, key) => `\${values.${key} ?? ''}`);
  return `\`${escaped}\``;
}
