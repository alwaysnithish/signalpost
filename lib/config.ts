// Brand and site values come from here or the settings table, never from page code.
export const config = {
  brand: process.env.NEXT_PUBLIC_BRAND_NAME ?? 'RawSignal',
  siteUrl: process.env.SITE_URL || undefined, // optional; the app derives its origin from the request (see lib/site.ts)
  languages: ['en', 'te'] as const,
};
export type Lang = (typeof config.languages)[number];
/** Feeds are language-mixed: 'all' returns every post once, in whatever language it was written. */
export type FeedLang = Lang | 'all';
export const formatPublicId = (n: number | string) => `RS-${String(n).padStart(6, '0')}`;
export const articlePath = (lang: Lang, slug: string) => `${lang === 'te' ? '/te' : ''}/${encodeURIComponent(slug)}`;
