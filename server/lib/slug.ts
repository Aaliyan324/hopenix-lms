/**
 * Converts text (e.g. title or company name) into a clean, URL-safe Unicode slug.
 * Preserves Urdu, Arabic, English, numbers, and combining marks while removing punctuation.
 */
export function slugify(text: string): string {
  if (!text) return '';
  return text
    .normalize('NFC')
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\p{M}\s-]/gu, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Safely decodes a URL parameter once (preventing double-decoding errors)
 * and normalizes it to NFC for consistent database lookup.
 */
export function normalizeSlugParam(param: string): string {
  if (!param) return '';
  let decoded = param;
  if (decoded.includes('%')) {
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      // Keep original if malformed percent-encoding
    }
  }
  return decoded.normalize('NFC');
}

/**
 * Returns the URL-safe slug for a company/publisher name.
 * Defaults to 'hopenix' if companyName is absent or empty.
 */
export function getCompanySlug(companyName?: string | null): string {
  if (!companyName || !companyName.trim()) return 'hopenix';
  const slug = slugify(companyName);
  return slug || 'hopenix';
}
