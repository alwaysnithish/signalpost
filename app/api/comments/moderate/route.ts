import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { can } from '@/lib/policy';
import { audit } from '@/lib/audit';

export async function POST(req: NextRequest) {
  const u = await getUser();
  if (!u || !can(u.roles, 'moderation')) return NextResponse.json({ error: 'Not allowed.' }, { status: 403 });
  const b = await req.json().catch(() => null);
  if (!b || !/^[0-9a-f-]{36}$/.test(b.comment_id) || !['approve', 'remove'].includes(b.action)) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  await q('update comments set status = $2 where id = $1::uuid', [b.comment_id, b.action === 'approve' ? 'visible' : 'removed']);
  await q('insert into moderation_actions(comment_id, actor_id, action) values ($1::uuid, $2::uuid, $3)', [b.comment_id, u.id, b.action]);
  await audit(u.id, `comment.${b.action}`, b.comment_id);
  return NextResponse.json({ ok: true });
}
