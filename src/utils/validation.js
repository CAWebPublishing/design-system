// src/utils/validation.js

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Validates a plain email address or `mailto:` URI.
 * Returns true for empty values unless `required` is true.
 */
export const isValidEmail = (value, { required = false } = {}) => {
  if (!value || typeof value !== 'string') {
    return !required;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return !required;
  }

  const address = trimmed.replace(/^mailto:/i, '').split('?')[0].trim();
  return EMAIL_REGEX.test(address);
};

/**
 * Normalizes an email address or `mailto:` string into a valid `mailto:` href.
 * Returns '' if invalid or empty.
 */
export const normalizeEmailHref = (value) => {
  if (!value || typeof value !== 'string') {
    return '';
  }

  const trimmed = value.trim();
  if (!trimmed || !isValidEmail(trimmed)) {
    return '';
  }

  return /^mailto:/i.test(trimmed) ? trimmed : `mailto:${trimmed}`;
};

/**
 * Validates whether a string is a well-formed http(s) URL.
 */
export const isValidUrl = (value, { required = false, protocols = ['https:', 'http:'] } = {}) => {
  if (!value || typeof value !== 'string') {
    return !required;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return !required;
  }

  try {
    const parsed = new URL(trimmed);
    return protocols.includes(parsed.protocol);
  } catch {
    return false;
  }
};

/**
 * Checks whether a URL's hostname matches a given domain (exact match or subdomain).
 */
export const matchesDomain = (url, domain) => {
  if (!domain) {
    return true;
  }

  if (!isValidUrl(url, { required: true })) {
    return false;
  }

  try {
    const hostname = new URL(url.trim()).hostname.toLowerCase();
    const targetDomain = domain.trim().toLowerCase().replace(/^\.+/, '');
    return hostname === targetDomain || hostname.endsWith(`.${targetDomain}`);
  } catch {
    return false;
  }
};

/**
 * Generic href validator and normalizer for links, emails, relative paths, and domain-scoped URLs.
 * Options:
 * - type: 'url' (default) | 'email' | 'any'
 * - domain: optional hostname constraint (e.g., 'github.com')
 * - allowRelative: allow relative paths ('/about', '#section', './page') when type !== 'email'
 * - required: fail when empty
 *
 * Returns `{ valid: boolean, href: string, reason?: string }`.
 */
export const validateHref = (
  href,
  { type = 'url', domain = '', allowRelative = false, required = false } = {}
) => {
  if (!href || typeof href !== 'string' || !href.trim()) {
    return required
      ? { valid: false, href: '', reason: 'Href is required.' }
      : { valid: true, href: '' };
  }

  const trimmed = href.trim();

  if (type === 'email' || (type === 'any' && (/^mailto:/i.test(trimmed) || isValidEmail(trimmed)))) {
    const normalized = normalizeEmailHref(trimmed);
    return normalized
      ? { valid: true, href: normalized }
      : { valid: false, href: '', reason: 'Invalid email address or mailto: URI.' };
  }

  if (allowRelative && (/^(\/|\.\.?\/|#)/.test(trimmed))) {
    return { valid: true, href: trimmed };
  }

  if (!isValidUrl(trimmed, { required: true })) {
    return {
      valid: false,
      href: '',
      reason: 'Invalid URL format (must start with https:// or http://).',
    };
  }

  if (domain && !matchesDomain(trimmed, domain)) {
    return {
      valid: false,
      href: '',
      reason: `URL host must match "${domain}".`,
    };
  }

  return { valid: true, href: trimmed };
};
