import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { allow } from '@/lib/ratelimit';
import { REPORTS_TO_HOLD } from '@/lib/moderation';

export async function POST(req: NextRequest) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: 'Sign in to report.' }, { status: 401 });
  const b = await req.json().catch(() => null);
  if (!b || !/^[0-9a-f-]{36}$/.test(b.comment_id)) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  if (!(await allow(`rep:${u.id}`, 10, 3600))) return NextResponse.json({ error: 'Too many reports.' }, { status: 429 });
  await q('insert into reports(comment_id, user_id, reason) values ($1::uuid, $2::uuid, $3) on conflict do nothing', [b.comment_id, u.id, String(b.reason ?? 'Reported').slice(0, 300)]);
  // Enough independent reports hold the comment automatically until a moderator looks.
  await q(`update comments set status = 'held' where id = $1::uuid and status = 'visible' and (select count(*) from reports where comment_id = $1::uuid) >= $2`, [b.comment_id, REPORTS_TO_HOLD]);
  return NextResponse.json({ ok: true });
}
