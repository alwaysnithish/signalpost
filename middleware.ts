import { NextResponse, type NextRequest } from 'next/server';
import { neon } from '@neondatabase/serverless';

export const config = { matcher: ['/((?!_next|api|.*\\..*).*)'] };
const isNum = (s?: string) => !!s && /^[0-9]+$/.test(s);

// Count URLs (/778 and /sports/123) permanently redirect (301) to the canonical slug URL.
export async function middleware(req: NextRequest) {
  const parts = req.nextUrl.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  const lang = parts[0] === 'te' ? 'te' : 'en';
  if (parts[0] === 'te') parts.shift();
  const byGlobal = parts.length === 1 && isNum(parts[0]);
  const byCat = parts.length === 2 && isNum(parts[1]);
  if (!byGlobal && !byCat) return NextResponse.next();

  const sql = neon(process.env.DATABASE_URL!);
  const rows = (byGlobal
    ? await sql.query(
        `select t.lang, t.slug from articles a join article_translations t on t.article_id = a.id
         where a.global_count = $1 and t.status = 'published' and a.status in ('published','corrected','withdrawn')
         order by (t.lang = $2) desc limit 1`, [Number(parts[0]), lang])
    : await sql.query(
        `select t.lang, t.slug from category_counts cc join categories c on c.id = cc.category_id
         join articles a on a.id = cc.article_id join article_translations t on t.article_id = a.id
         where c.slug = $1 and cc.count = $2 and t.status = 'published' and a.status in ('published','corrected','withdrawn')
         order by (t.lang = $3) desc limit 1`, [parts[0], Number(parts[1]), lang])) as { lang: string; slug: string }[];
  if (!rows[0]) return NextResponse.next();
  const target = `${rows[0].lang === 'te' ? '/te' : ''}/${encodeURIComponent(rows[0].slug)}`;
  return NextResponse.redirect(new URL(target, req.url), 301);
}
