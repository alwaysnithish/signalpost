import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { articlePath } from '@/lib/config';
import { originOf } from '@/lib/site';

export async function GET(req: NextRequest, { params }: { params: { code: string } }) {
  const code = params.code.toLowerCase();
  const r = (await q<{ status: string; lang: 'en' | 'te'; slug: string }>(
    `select a.status, t.lang, t.slug from short_links s join articles a on a.id = s.article_id
     join article_translations t on t.article_id = a.id
     where s.code = $1 and s.active and t.status in ('published','withdrawn','removed')
     order by (t.lang = 'en') desc limit 1`, [code]))[0];
  if (!r) return new NextResponse('Not found', { status: 404 });
  if (r.status === 'removed') return new NextResponse('This link is no longer available.', { status: 410 });
  q('insert into short_link_clicks(code, ref) values ($1, $2)', [code, req.headers.get('referer')?.slice(0, 200) ?? null]).catch(() => {});
  return NextResponse.redirect(new URL(articlePath(r.lang, r.slug), originOf(req.headers)), 302);
}
