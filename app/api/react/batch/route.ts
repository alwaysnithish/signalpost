import { NextRequest, NextResponse } from 'next/server';
import { getUser } from '@/lib/auth';
import { visitorId, reactionStates } from '@/lib/reactions';

// One request for a whole screenful of posts: how many reactions, what I chose, whether I saved it.
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null);
  const ids: string[] = Array.isArray(b?.ids) ? b.ids.filter((x: unknown) => typeof x === 'string' && /^[0-9a-f-]{36}$/.test(x)).slice(0, 60) : [];
  const u = await getUser();
  return NextResponse.json({ states: await reactionStates(ids, u?.id, visitorId()) }, { headers: { 'cache-control': 'no-store' } });
}
