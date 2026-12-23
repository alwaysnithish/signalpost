import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';

export const dynamic = 'force-dynamic';
// Polled by the live page every few seconds. Returns only updates newer than `since`, so no full reload is needed.
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('event') ?? '';
  const since = Math.max(0, Math.min(Number(req.nextUrl.searchParams.get('since') ?? 0) || 0, 2 ** 52));
  if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: 'Invalid event.' }, { status: 400 });
  const full = req.nextUrl.searchParams.get('full') === '1';
  const rows = await q<{ id: string; body: string; kind: string; pinned: boolean; image: string | null; created_at: string }>(
    full ? `select u.id::text, u.body, u.kind, u.pinned, case when u.media_id is not null then '/media/' || u.media_id || '?w=1200' end as image, u.created_at from live_updates u where u.event_id = $1::uuid order by u.id desc limit 100`
         : `select u.id::text, u.body, u.kind, u.pinned, case when u.media_id is not null then '/media/' || u.media_id || '?w=1200' end as image, u.created_at from live_updates u where u.event_id = $1::uuid and u.id > $2::bigint order by u.id limit 100`, full ? [id] : [id, since]);
  const ev = (await q<{ status: string; score: unknown; n: number }>(`select e.status, e.score, (select count(*)::int from live_updates x where x.event_id = e.id) as n from live_events e where e.id = $1::uuid`, [id]))[0];
  return NextResponse.json({ updates: rows.map((r) => ({ ...r, id: Number(r.id) })), status: ev?.status ?? null, score: ev?.score ?? null, n: ev?.n ?? 0 });
}
