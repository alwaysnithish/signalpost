import { NextRequest } from 'next/server';
import { q } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
// Server-Sent Events. The server checks for new updates every 3 seconds and pushes them to the page.
// The stream closes after 9 minutes (the browser reconnects) or when the event has ended.
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('event') ?? '';
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response('Invalid event', { status: 400 });
  let last = Math.max(0, Math.min(Number(req.nextUrl.searchParams.get('since')) || 0, 2 ** 52));
  const enc = new TextEncoder();
  let closed = false;
  let tick: ReturnType<typeof setInterval> | undefined;
  let beat: ReturnType<typeof setInterval> | undefined;
  let stop: ReturnType<typeof setTimeout> | undefined;
  const stream = new ReadableStream<Uint8Array>({
    start(ctrl) {
      const send = (ev: string, data: unknown) => { if (!closed) ctrl.enqueue(enc.encode(`event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`)); };
      const close = () => {
        if (closed) return;
        closed = true;
        clearInterval(tick); clearInterval(beat); clearTimeout(stop);
        try { ctrl.close(); } catch {}
      };
      const check = async () => {
        if (closed) return;
        try {
          const rows = await q<{ id: string; body: string; created_at: string }>(
            'select id::text, body, created_at from live_updates where event_id = $1::uuid and id > $2::bigint order by id limit 100', [id, last]);
          const ev = (await q<{ status: string; score: unknown }>('select status, score from live_events where id = $1::uuid', [id]))[0];
          if (!ev) { send('error', { message: 'not found' }); close(); return; }
          if (rows.length) {
            last = Number(rows[rows.length - 1].id);
            send('updates', rows.map((r) => ({ ...r, id: Number(r.id) })));
          }
          send('state', { status: ev.status, score: ev.score });
          if (ev.status === 'ended') close();
        } catch { /* transient database error: try again on the next tick */ }
      };
      tick = setInterval(check, 3000);
      beat = setInterval(() => { if (!closed) ctrl.enqueue(enc.encode(': ping\n\n')); }, 15000);
      stop = setTimeout(close, 9 * 60 * 1000);
      req.signal.addEventListener('abort', close);
      check();
    },
    cancel() { closed = true; clearInterval(tick); clearInterval(beat); clearTimeout(stop); },
  });
  return new Response(stream, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no' } });
}
