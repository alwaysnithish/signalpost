import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';

export const dynamic = 'force-dynamic';
// Polled by the live page every few seconds. Returns only updates newer than `since`, so no full reload is needed.
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('event') ?? '';
  const since = Math.max(0, Math.min(Number(req.nextUrl.searchParams.get('since') ?? 0) || 0, 2 ** 52));
  if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: 'Invalid event.' }, { status: 400 });
  const rows = await q<{ id: string; body: string; created_at: string }>(
    'select id, body, created_at from live_updates where event_id = $1::uuid and id > $2::bigint order by id limit 100', [id, since]);
  const ev = (await q<{ status: string; score: unknown }>('select status, score from live_events where id = $1::uuid', [id]))[0];
  return NextResponse.json({ updates: rows.map((r) => ({ ...r, id: Number(r.id) })), status: ev?.status ?? null, score: ev?.score ?? null });
}
