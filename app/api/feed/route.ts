import { NextRequest, NextResponse } from 'next/server';
import { latest } from '@/lib/articles';
import { getUser } from '@/lib/auth';
import { q } from '@/lib/db';

// The next page of the "Latest" feed, for "Load more" and endless scrolling. /api/feed?before=<time of the last post you have>&f=<format>
export async function GET(req: NextRequest) {
  const before = req.nextUrl.searchParams.get('before');
  if (!before || Number.isNaN(Date.parse(before))) return NextResponse.json({ error: 'before is required.' }, { status: 400 });
  const f = req.nextUrl.searchParams.get('f') || undefined;
  if (f && !/^[a-z]{3,12}$/.test(f)) return NextResponse.json({ error: 'Bad filter.' }, { status: 400 });
  const items = await latest('all', f, new Date(before).toISOString()).catch(() => []);
  const u = await getUser();
  const hidden = u ? new Set((await q<{ article_id: string }>('select article_id from user_hidden where user_id = $1::uuid', [u.id]).catch(() => [])).map((r) => r.article_id)) : new Set<string>();
  const out = items.filter((i) => !i.article_id || !hidden.has(i.article_id));
  return NextResponse.json({ items: out, next: items.length >= 20 ? items[items.length - 1].published_at : null }, { headers: { 'cache-control': 'private, max-age=30' } });
}
