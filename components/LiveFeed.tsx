'use client';
import { useEffect, useRef, useState } from 'react';

type U = { id: number; body: string; created_at: string };
type Score = Record<string, { name: string; score: string } | undefined>;

export default function LiveFeed({ eventId, initial, status, score }: { eventId: string; initial: U[]; status: string; score: Score }) {
  const [items, setItems] = useState<U[]>(initial);
  const [sc, setSc] = useState<Score>(score);
  const [st, setSt] = useState(status);
  const [mode, setMode] = useState<'push' | 'poll'>('push');
  const seen = useRef(new Set(initial.map((i) => i.id)));
  const last = useRef(Math.max(0, ...initial.map((i) => i.id)));

  useEffect(() => {
    let alive = true, es: EventSource | null = null, timer: ReturnType<typeof setTimeout> | undefined;
    const add = (list: U[]) => {
      const fresh = list.filter((x) => !seen.current.has(x.id));
      if (!fresh.length) return;
      fresh.forEach((x) => { seen.current.add(x.id); last.current = Math.max(last.current, x.id); });
      setItems((p) => [...fresh.slice().reverse(), ...p].slice(0, 200));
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

  const teams = Object.values(sc).filter((x): x is { name: string; score: string } => !!x && !!x.name);
  return (
    <div className="space-y-3">
      <div className="glass rounded-3xl p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="chip">{st === 'ended' ? 'Ended' : st === 'live' ? 'Live' : 'Upcoming'}</span>
          <span className="text-xs text-[var(--mu)]">{mode === 'push' ? 'Live connection' : 'Updating every few seconds'}</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {teams.map((t) => <div key={t.name}><p className="text-sm text-[var(--mu)]">{t.name}</p><p className="text-3xl font-extrabold">{t.score}</p></div>)}
        </div>
      </div>
      <section className="glass rounded-3xl p-4" aria-live="polite" aria-label="Updates">
        <h2 className="gh">Updates</h2>
        {items.length === 0 && <p className="px-2 py-2 text-[var(--mu)]">No updates yet.</p>}
        <ul>{items.map((u) => <li key={u.id} className="border-b border-[var(--line)] px-2 py-2"><span className="text-sm text-[var(--mu)]">{new Date(u.created_at).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })} IST</span> {u.body}</li>)}</ul>
      </section>
    </div>
  );
}
