'use client';
import { useEffect, useRef, useState } from 'react';
import TimeAgo from './TimeAgo';

type U = { id: number; body: string; created_at: string };
type Team = { name: string; score: string; overs?: string };
type Score = { a?: Team; b?: Team; note?: string; batting?: string };

// Picks out cricket moments so the timeline reads at a glance.
function moment(body: string): { tag: string; tone: string } | null {
  if (/\b(wicket|bowled|lbw|caught|run[ -]?out|stumped|out!)\b/i.test(body)) return { tag: 'W', tone: 'bg-[var(--er)] text-white' };
  if (/\b(six|sixer)\b|\b6!/i.test(body)) return { tag: '6', tone: 'bg-[var(--ok)] text-[var(--bg)]' };
  if (/\b(four|boundary)\b|\b4!/i.test(body)) return { tag: '4', tone: 'bg-[var(--bl)] text-[var(--bg)]' };
  if (/\b(fifty|half[- ]century|century|hundred)\b/i.test(body)) return { tag: '★', tone: 'bg-[var(--wr)] text-white' };
  return null;
}

export default function LiveFeed({ eventId, initial, status, score }: { eventId: string; initial: U[]; status: string; score: Score }) {
  const [items, setItems] = useState<U[]>(initial);
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  const [sc, setSc] = useState<Score>(score ?? {});
  const [st, setSt] = useState(status);
  const [mode, setMode] = useState<'push' | 'poll'>('push');
  const seen = useRef(new Set(initial.map((i) => i.id)));
  const last = useRef(Math.max(0, ...initial.map((i) => i.id)));

  useEffect(() => {
    let alive = true, es: EventSource | null = null, timer: ReturnType<typeof setTimeout> | undefined;
    const add = (list: U[]) => {
      const f = list.filter((x) => !seen.current.has(x.id));
      if (!f.length) return;
      f.forEach((x) => { seen.current.add(x.id); last.current = Math.max(last.current, x.id); });
      setItems((p) => [...f.slice().reverse(), ...p].slice(0, 300));
      setFresh((p) => new Set([...p, ...f.map((x) => x.id)]));
      setTimeout(() => setFresh((p) => { const n = new Set(p); f.forEach((x) => n.delete(x.id)); return n; }), 6000);
    };
    const poll = async () => {
      try {
        const r = await fetch(`/api/live?event=${eventId}&since=${last.current}`, { cache: 'no-store' });
        const j = await r.json();
        if (!alive) return;
        add(j.updates ?? []);
        if (j.score) setSc(j.score);
        if (j.status) setSt(j.status);
        if (j.status === 'ended') return;
      } catch {}
      if (alive) timer = setTimeout(poll, 8000);
    };
    if (typeof EventSource === 'undefined') { setMode('poll'); poll(); }
    else {
      es = new EventSource(`/api/live/stream?event=${eventId}&since=${last.current}`);
      es.addEventListener('updates', (e) => add(JSON.parse((e as MessageEvent).data)));
      es.addEventListener('state', (e) => { const d = JSON.parse((e as MessageEvent).data); setSt(d.status); setSc(d.score ?? {}); if (d.status === 'ended') es?.close(); });
      es.onerror = () => { if (!alive) return; es?.close(); es = null; setMode('poll'); poll(); };
    }
    return () => { alive = false; es?.close(); clearTimeout(timer); };
  }, [eventId]);

  const teams = ([['a', sc.a], ['b', sc.b]] as const).filter((x): x is readonly ['a' | 'b', Team] => !!x[1]?.name);
  return (
    <div className="space-y-4">
      <div className="glass rounded-lg p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="chip inline-flex items-center gap-1.5">{st === 'live' && <span className="pulse" aria-hidden="true" />}{st === 'ended' ? 'Ended' : st === 'live' ? 'Live' : 'Upcoming'}</span>
          <span className="text-xs text-[var(--mu)]">{st === 'ended' ? 'Final' : mode === 'push' ? 'Updating live' : 'Refreshing every few seconds'}</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-4">
          {teams.map(([k, t]) => (
            <div key={k} className={sc.batting === k && st === 'live' ? 'border-l-2 border-[var(--bl)] pl-3' : 'pl-3'}>
              <p className="text-sm text-[var(--mu)]">{t.name}{sc.batting === k && st === 'live' && <span className="ml-1.5 text-[var(--bl)]">● batting</span>}</p>
              <p className="headline text-[2rem] font-extrabold leading-tight">{t.score}</p>
              {t.overs && <p className="text-sm text-[var(--t2)]">{t.overs} ov</p>}
            </div>
          ))}
        </div>
        {sc.note && <p className="mt-3 border-t border-[var(--line)] pt-3 text-[15px] font-medium">{sc.note}</p>}
      </div>

      <section aria-live="polite" aria-label="Timeline">
        <h2 className="gh">Timeline</h2>
        {items.length === 0 && <p className="px-2 py-2 text-[var(--mu)]">No updates yet. This page updates by itself.</p>}
        <ol className="relative ml-2 border-l border-[var(--line)]">
          {items.map((u) => {
            const m = moment(u.body);
            return (
              <li key={u.id} className={`relative py-3 pl-6 pr-2 transition-colors duration-1000 ${fresh.has(u.id) ? 'bg-[var(--sf)]' : ''}`}>
                <span aria-hidden="true" className={`absolute -left-[5px] top-[1.15rem] h-2.5 w-2.5 rounded-full ${m ? 'bg-[var(--bl)]' : 'bg-[var(--mu)]'} ring-4 ring-[var(--bg)]`} />
                <p className="mb-0.5 flex items-center gap-2 text-xs text-[var(--mu)]">
                  <TimeAgo iso={u.created_at} className="font-semibold text-[var(--t2)]" />
                  <span>· {new Date(u.created_at).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })} IST</span>
                  {fresh.has(u.id) && <span className="tp">New</span>}
                </p>
                <p className="flex items-start gap-2 text-[16px] leading-snug">
                  {m && <span className={`mt-0.5 grid h-5 min-w-5 place-items-center rounded px-1 text-[11px] font-bold ${m.tone}`}>{m.tag}</span>}
                  <span>{u.body}</span>
                </p>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
