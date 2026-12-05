import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { allow } from '@/lib/ratelimit';
import { needsHold } from '@/lib/moderation';
import { notify } from '@/lib/notify';

const UUID = /^[0-9a-f-]{36}$/;

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('article_id') ?? '';
  if (!UUID.test(id)) return NextResponse.json({ error: 'Invalid article.' }, { status: 400 });
  const u = await getUser();
  const rows = await q(
    `select c.id, c.parent_id, c.body, c.created_at, c.status, coalesce(u.display_name, split_part(u.email, '@', 1)) as author, (c.user_id = $2::uuid) as mine
     from comments c join users u on u.id = c.user_id
     where c.article_id = $1::uuid and (c.status = 'visible' or (c.status = 'held' and c.user_id = $2::uuid))
     order by c.created_at limit 200`, [id, u?.id ?? null]);
  return NextResponse.json({ comments: rows, signedIn: !!u });
}

export async function POST(req: NextRequest) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: 'Sign in to comment.' }, { status: 401 });
  const b = await req.json().catch(() => null);
  const body = String(b?.body ?? '').trim();
  if (!b || !UUID.test(b.article_id) || (b.parent_id && !UUID.test(b.parent_id)) || !body || body.length > 2000)
    return NextResponse.json({ error: 'Write between 1 and 2000 characters.' }, { status: 400 });
  if (!(await allow(`cmt:${u.id}`, 5, 60))) return NextResponse.json({ error: 'You are commenting too fast. Wait a minute.' }, { status: 429 });
  const terms = (await q<{ value: string[] }>("select value from settings where key = 'blocked_terms'"))[0]?.value ?? [];
  const status = needsHold(body, Array.isArray(terms) ? terms : []) ? 'held' : 'visible';
  const r = await q<{ id: string; status: string }>(
    `insert into comments(article_id, user_id, parent_id, body, status)
     select $1::uuid, $2::uuid, $3::uuid, $4::text, $5::text
     where exists (select 1 from articles where id = $1::uuid and status in ('published','corrected'))
       and ($3::uuid is null or exists (select 1 from comments p where p.id = $3::uuid and p.article_id = $1::uuid and p.parent_id is null and p.status = 'visible'))
     returning id, status`, [b.article_id, u.id, b.parent_id ?? null, body, status]);
  if (!r[0]) return NextResponse.json({ error: 'This story or comment is not open for replies.' }, { status: 409 });
  if (b.parent_id) {
    const p = (await q<{ user_id: string }>('select user_id from comments where id = $1::uuid', [b.parent_id]))[0];
    if (p && p.user_id !== u.id) await notify(p.user_id, 'reply', 'Someone replied to your comment', '/notifications').catch(() => {});
  }
  return NextResponse.json({ id: r[0].id, status: r[0].status }, { status: 201 });
}
