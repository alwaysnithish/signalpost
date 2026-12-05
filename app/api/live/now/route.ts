import { NextResponse } from 'next/server';
import { q } from '@/lib/db';

export const dynamic = 'force-dynamic';
// Events that are live right now, with their scoreboard. Polled by the "Live now" strip.
export async function GET() {
  const events = await q<{ slug: string; title: string; sport: string; score: unknown }>(
    "select slug, title, sport, score from live_events where status = 'live' order by created_at desc limit 3").catch(() => []);
  return NextResponse.json({ events }, { headers: { 'cache-control': 'no-store' } });
}
