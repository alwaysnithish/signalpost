import { NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  if (!/^[0-9a-f-]{36}$/.test(params.id)) return NextResponse.json({ error: 'Invalid id.' }, { status: 400 });
  // You can delete your own comment; admins can delete any comment.
  const r = await q<{ id: string }>("update comments set status = 'removed' where id = $1::uuid and (user_id = $2::uuid or $3::boolean) returning id",
    [params.id, u.id, u.roles.includes('admin')]);
  if (!r[0]) return NextResponse.json({ error: 'You can only delete your own comments.' }, { status: 403 });
  return NextResponse.json({ ok: true });
}
