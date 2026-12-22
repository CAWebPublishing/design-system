// scripts/divi/utils.js
import fs from 'node:fs';

export function renderTemplate(templatePath, replacements) {
  if (!fs.existsSync(templatePath)) {
    return null;
  }
  let output = fs.readFileSync(templatePath, 'utf8');
  Object.entries(replacements).forEach(([token, value]) => {
    output = output.split(token).join(value);
  });
  return output;
}

export function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

export function deepMerge(target, source) {
  const output = { ...target };
  Object.entries(source).forEach(([k, v]) => {
    if (isPlainObject(v) && isPlainObject(output[k])) {
      output[k] = deepMerge(output[k], v);
    } else if (typeof v === 'boolean' && typeof output[k] === 'boolean') {
      output[k] = output[k] || v;
    } else {
      output[k] = v;
    }
  });
  return output;
}

// Convert strings like "Card", "hero-banner", or "standout-highlight" into Title Case ("Standout Highlight")
export function toTitleCase(str) {
  if (!str) return '';
  return str
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[-_]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

// Convert strings like "Card", "hero-banner", or "standout_highlight" into PascalCase ("StandoutHighlight")
export function toPascalCase(str) {
  if (!str) return '';
  return str
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[-_]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
}

// Pluralize the final word of a Title Case string (e.g., "Card" -> "Cards", "Gallery" -> "Galleries")
export function pluralizeTitle(title) {
  const words = title.split(' ');
  const last = words[words.length - 1];
  if (!last) return title;

  if (/[^aeiou]y$/i.test(last)) {
    words[words.length - 1] = last.replace(/y$/i, 'ies');
  } else if (/(s|x|z|ch|sh)$/i.test(last)) {
    words[words.length - 1] = `${last}es`;
  } else {
    words[words.length - 1] = `${last}s`;
  }
  return words.join(' ');
}

// Convert folder or attribute names to snake_case (e.g., "HeroBanner" -> "hero_banner", "showImage" -> "show_image")
export function toSnakeCase(str) {
  return str
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[-\s]+/g, '_')
    .toLowerCase();
}

export function resolveDiviType(meta = {}) {
  const controlType = typeof meta.control === 'string' ? meta.control : meta.control?.type;
  return meta.divi?.type || meta.divi?.diviType || meta.diviType || (controlType === 'file' ? 'upload' : controlType) || 'text';
}
