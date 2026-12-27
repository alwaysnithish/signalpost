import { NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { sanitize } from '@/lib/sanitize';

export const dynamic = 'force-dynamic';

// The full text of a published post, so the feed can open it in place (like expanding a post on a timeline).
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) return NextResponse.json({ error: 'bad id' }, { status: 400 });
  const rows = await q<{ body_html: string; lang: string }>(
    `select t.body_html, t.lang from article_translations t join articles a on a.id = t.article_id
     where a.id = $1::uuid and t.status = 'published' and a.status in ('published','corrected')
     order by (t.lang = 'en') desc limit 1`, [params.id]).catch(() => []);
  if (!rows[0]) return NextResponse.json({ error: 'not found' }, { status: 404 });
  // The feed card hides its picture gallery while the full post is open, so the text comes back whole, with every picture in its place.
  const html = sanitize(rows[0].body_html);
  return NextResponse.json({ html, lang: rows[0].lang }, { headers: { 'cache-control': 'public, max-age=30' } });
}
