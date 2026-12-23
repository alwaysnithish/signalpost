import { NextResponse } from 'next/server';
import { q } from '@/lib/db';

export const dynamic = 'force-dynamic';
// Events that are live right now, with their scoreboard. Polled by the "Live now" strip.
export async function GET() {
  const events = await q<{ slug: string; title: string; sport: string; score: unknown; last_body: string | null }>(
    "select e.slug, e.title, e.sport, e.score, (select body from live_updates u where u.event_id = e.id order by u.id desc limit 1) as last_body from live_events e where e.status = 'live' order by e.created_at desc limit 3").catch(() => []);
  return NextResponse.json({ events }, { headers: { 'cache-control': 'no-store' } });
}
