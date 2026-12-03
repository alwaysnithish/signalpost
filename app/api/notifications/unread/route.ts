import { NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export async function GET() {
  const u = await getUser();
  if (!u) return NextResponse.json({ unread: 0 });
  const r = await q<{ n: number }>('select count(*)::int as n from notifications where user_id = $1::uuid and read_at is null', [u.id]);
  return NextResponse.json({ unread: r[0]?.n ?? 0 });
}
