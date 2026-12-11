import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { originOf } from '@/lib/site';

export const dynamic = 'force-dynamic';
export default function robots(): MetadataRoute.Robots {
  const o = originOf(headers());
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/studio', '/admin', '/api', '/account', '/me', '/notifications', '/short-links', '/support/track'] }],
    sitemap: [`${o}/sitemap.xml`, `${o}/news-sitemap.xml`],
  };
}
