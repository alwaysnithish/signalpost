import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';

export const dynamic = 'force-dynamic';
// Used by middleware.ts when it cannot query the database itself (behind a proxy, or with a local database).
// Answers only "which story does this count URL (/778 or /sports/123) point to": public information.
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams, lang = sp.get('l') === 'te' ? 'te' : 'en', n = Number(sp.get('n'));
  if (!Number.isInteger(n) || n < 1) return NextResponse.json({ row: null });
  const cat = sp.get('c');
  const rows = cat
    ? await q(`select t.lang, t.slug from category_counts cc join categories c on c.id = cc.category_id
               join articles a on a.id = cc.article_id join article_translations t on t.article_id = a.id
               where c.slug = $1 and cc.count = $2 and t.status = 'published' and a.status in ('published','corrected','withdrawn')
               order by (t.lang = $3) desc limit 1`, [cat, n, lang]).catch(() => [])
    : await q(`select t.lang, t.slug from articles a join article_translations t on t.article_id = a.id
               where a.global_count = $1 and t.status = 'published' and a.status in ('published','corrected','withdrawn')
               order by (t.lang = $2) desc limit 1`, [n, lang]).catch(() => []);
  return NextResponse.json({ row: rows[0] ?? null });
}
