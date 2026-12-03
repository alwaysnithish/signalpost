import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: 'Sign in to tune your feed.' }, { status: 401 });
  const b = await req.json().catch(() => null);
  if (!b || !/^[0-9a-f-]{36}$/.test(String(b.article_id))) return NextResponse.json({ error: 'Invalid story.' }, { status: 400 });
  await q('insert into user_hidden(user_id, article_id) values ($1::uuid, $2::uuid) on conflict do nothing', [u.id, b.article_id]);
  return NextResponse.json({ ok: true });
}
