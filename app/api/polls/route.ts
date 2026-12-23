import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { allow } from '@/lib/ratelimit';

export async function GET(req: NextRequest) {
  const u = await getUser();
  const one = req.nextUrl.searchParams.get('id');
  if (one && !/^[0-9a-f-]{36}$/.test(one)) return NextResponse.json({ error: 'Invalid id.' }, { status: 400 });
  const polls = await q(
    `select p.id, p.public_id::int as public_id, p.question, p.closes_at, (p.closes_at is not null and p.closes_at <= now()) as closed,
       coalesce(json_agg(json_build_object('id', o.id, 'label', o.label, 'votes', (select count(*) from poll_votes v where v.option_id = o.id)::int) order by o.position) filter (where o.id is not null), '[]'::json) as options,
       (select option_id from poll_votes v where v.poll_id = p.id and v.user_id = $1::uuid) as mine
     from polls p left join poll_options o on o.poll_id = p.id
     where p.active and ($2::uuid is null or p.id = $2::uuid) group by p.id order by p.created_at desc limit 50`, [u?.id ?? null, one]);
  return NextResponse.json({ polls, signedIn: !!u });
}

export async function POST(req: NextRequest) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: 'Sign in to vote.' }, { status: 401 });
  const b = await req.json().catch(() => null);
  if (!b || !/^[0-9a-f-]{36}$/.test(b.poll_id) || !Number.isInteger(b.option_id)) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  if (!(await allow(`vote:${u.id}`, 30, 60))) return NextResponse.json({ error: 'Slow down a little.' }, { status: 429 });
  try {
    const r = await q(
      `insert into poll_votes(poll_id, user_id, option_id)
       select $1::uuid, $2::uuid, $3::int where exists (select 1 from polls where id = $1::uuid and active and (closes_at is null or closes_at > now()))
       on conflict do nothing returning 1`, [b.poll_id, u.id, b.option_id]);
    if (!r.length) return NextResponse.json({ error: 'You already voted, or this poll is closed.' }, { status: 409 });
  } catch { return NextResponse.json({ error: 'That option does not belong to this poll.' }, { status: 400 }); }
  return NextResponse.json({ ok: true });
}
