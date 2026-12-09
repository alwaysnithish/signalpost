import { NextResponse, type NextRequest } from 'next/server';
import { neon } from '@neondatabase/serverless';
import { chooseDriver, proxyFor } from './lib/dbConfig';

export const config = {
  matcher: ['/((?!_next|api|.*\\..*).*)'],
};

const isNum = (s?: string) => !!s && /^[0-9]+$/.test(s);

// Redirect numeric count URLs to their canonical article URLs.
export async function middleware(req: NextRequest) {
  const parts = req.nextUrl.pathname
    .split('/')
    .filter(Boolean)
    .map(decodeURIComponent);

  const lang = parts[0] === 'te' ? 'te' : 'en';

  if (parts[0] === 'te') parts.shift();

  const byGlobal = parts.length === 1 && isNum(parts[0]);
  const byCat = parts.length === 2 && isNum(parts[1]);

  if (!byGlobal && !byCat) {
    return NextResponse.next();
  }

  const dbUrl = process.env.DATABASE_URL ?? '';

  if (!dbUrl) {
    console.error('DATABASE_URL is not configured');
    return NextResponse.next();
  }

  let rows: { lang: string; slug: string }[] = [];

  try {
    let host = '';
    try {
      host = new URL(dbUrl).hostname;
    } catch {}

    // Use the internal API when a proxy or local PostgreSQL driver is required.
    if (chooseDriver(dbUrl) === 'pg' || proxyFor(host)) {
      const url = new URL('/api/internal/resolve', req.url);

      url.searchParams.set('l', lang);
      url.searchParams.set('n', parts[byGlobal ? 0 : 1]);

      if (byCat) {
        url.searchParams.set('c', parts[0]);
      }

      const response = await fetch(url, {
        signal: AbortSignal.timeout(5000),
        cache: 'no-store',
      });

      if (!response.ok) return NextResponse.next();

      const result = await response.json() as {
        row: { lang: string; slug: string } | null;
      };

      rows = result.row ? [result.row] : [];
    } else {
      const sql = neon(dbUrl);

      rows = byGlobal
        ? await sql`
            SELECT t.lang, t.slug
            FROM articles a
            JOIN article_translations t ON t.article_id = a.id
            WHERE a.global_count = ${Number(parts[0])}
              AND t.status = 'published'
              AND a.status IN ('published', 'corrected', 'withdrawn')
            ORDER BY (t.lang = ${lang}) DESC
            LIMIT 1
          ` as { lang: string; slug: string }[]
        : await sql`
            SELECT t.lang, t.slug
            FROM category_counts cc
            JOIN categories c ON c.id = cc.category_id
            JOIN articles a ON a.id = cc.article_id
            JOIN article_translations t ON t.article_id = a.id
            WHERE c.slug = ${parts[0]}
              AND cc.count = ${Number(parts[1])}
              AND t.status = 'published'
              AND a.status IN ('published', 'corrected', 'withdrawn')
            ORDER BY (t.lang = ${lang}) DESC
            LIMIT 1
          ` as { lang: string; slug: string }[];
    }
  } catch (error) {
    console.error('Numeric URL resolution failed:', error);
    return NextResponse.next();
  }

  if (!rows[0]) {
    return NextResponse.next();
  }

  const target = `${rows[0].lang === 'te' ? '/te' : ''}/${encodeURIComponent(rows[0].slug)}`;

  return NextResponse.redirect(new URL(target, req.url), 301);
}
