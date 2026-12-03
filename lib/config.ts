// Brand and site values come from here or the settings table, never from page code.
export const config = {
  brand: process.env.NEXT_PUBLIC_BRAND_NAME ?? 'SignalPost',
  siteUrl: process.env.SITE_URL || undefined, // optional; the app derives its origin from the request (see lib/site.ts)
  languages: ['en', 'te'] as const,
};
export type Lang = (typeof config.languages)[number];
export const formatPublicId = (n: number | string) => `SP-${String(n).padStart(6, '0')}`;
export const articlePath = (lang: Lang, slug: string) => `${lang === 'te' ? '/te' : ''}/${encodeURIComponent(slug)}`;
