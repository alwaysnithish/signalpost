import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { articlePath } from '@/lib/config';
import { originOf } from '@/lib/site';
import { decodeShort } from '@/lib/shortcode';

// /s/<code> redirects to the current address of the item. Codes are built from permanent IDs (A = story, P = poll, L = live event),
// so they keep working when a title or slug changes. Older random codes in the short_links table still resolve.
export async function GET(req: NextRequest, { params }: { params: { code: string } }) {
  const origin = originOf(req.headers);
  const go = (path: string) => NextResponse.redirect(new URL(path, origin), 302);
  const track = (code: string) => q('insert into short_link_clicks(code, ref) values ($1, $2)', [code, req.headers.get('referer')?.slice(0, 200) ?? null]).catch(() => {});

  const d = decodeShort(params.code);
  if (d) {
    if (d.kind === 'A') {
      const r = (await q<{ status: string; lang: 'en' | 'te'; slug: string }>(
        `select a.status, t.lang, t.slug from articles a join article_translations t on t.article_id = a.id
         where a.public_id = $1::bigint and t.status in ('published','withdrawn','removed') order by (t.lang = 'en') desc limit 1`, [d.id]).catch(() => []))[0];
      if (!r) return new NextResponse('Not found', { status: 404 });
      if (r.status === 'removed') return new NextResponse('This link is no longer available.', { status: 410 });
      track(params.code); return go(articlePath(r.lang, r.slug));
    }
    if (d.kind === 'P') {
      const r = (await q<{ id: string }>('select public_id::text as id from polls where public_id = $1::bigint', [d.id]).catch(() => []))[0];
      if (!r) return new NextResponse('Not found', { status: 404 });
      track(params.code); return go(`/polls/${r.id}`);
    }
    const r = (await q<{ slug: string }>('select slug from live_events where public_id = $1::bigint', [d.id]).catch(() => []))[0];
    if (!r) return new NextResponse('Not found', { status: 404 });
    track(params.code); return go(`/live/${r.slug}`);
  }

  const code = params.code.toLowerCase();
  const r = (await q<{ status: string; lang: 'en' | 'te'; slug: string }>(
    `select a.status, t.lang, t.slug from short_links s join articles a on a.id = s.article_id
     join article_translations t on t.article_id = a.id
     where s.code = $1 and s.active and t.status in ('published','withdrawn','removed')
     order by (t.lang = 'en') desc limit 1`, [code]))[0];
  if (!r) return new NextResponse('Not found', { status: 404 });
  if (r.status === 'removed') return new NextResponse('This link is no longer available.', { status: 410 });
  track(code);
  return go(articlePath(r.lang, r.slug));
}
