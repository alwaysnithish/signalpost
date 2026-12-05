export const RESERVED = new Set([
  'te', 'en', 'api', 'admin', 'login', 'logout', 'register', 'search', 'latest', 'categories', 'for-you',
  'daily-digest', 'live', 'communities', 'locality', 'polls', 'tags', 'hashtags', 'profile', 'saved',
  'notifications', 'verify', 'shorten', 'support', 'copyright', 'about', 'contact', 'editorial-policy',
  'privacy', 'terms', 'sitemap.xml', 'robots.txt', 's', 'feed', 'posts',
  'account', 'studio', 'forgot', 'reset', 'me', 'media', 'short-links', 'verify-email', 'admin', 'categories',
]);

export function normalizeSlug(input: string): string {
  return input.normalize('NFC').trim().toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
}

/** Returns an error message, or null when the slug is allowed. */
export function validateSlug(slug: string, categorySlugs: string[] = []): string | null {
  if (!slug) return 'Slug is required.';
  if (slug !== normalizeSlug(slug)) return 'Slug must be normalized (lowercase, hyphen-separated, NFC).';
  if (/^\p{Nd}+$/u.test(slug)) return 'Slug cannot be only numbers.';
  if (RESERVED.has(slug) || categorySlugs.includes(slug)) return 'This slug is reserved.';
  return null;
}
