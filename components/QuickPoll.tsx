'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

type P = { id: string; question: string; closed: boolean; options: { id: number; label: string; votes: number }[]; mine: number | null };

export default function QuickPoll() {
  const [p, setP] = useState<P | null | undefined>(undefined);
  const [msg, setMsg] = useState('');
  const load = useCallback(() => fetch('/api/polls', { cache: 'no-store' }).then((r) => r.json()).then((j) => setP((j.polls as P[]).find((x) => !x.closed) ?? null)).catch(() => setP(null)), []);
  useEffect(() => { load(); }, [load]);
  async function vote(optionId: number) {
    if (!p) return;
    const r = await fetch('/api/polls', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ poll_id: p.id, option_id: optionId }) });
    if (r.status === 401) { location.href = '/login'; return; }
    setMsg(r.ok ? '' : (await r.json().catch(() => ({}))).error ?? 'Could not vote.');
    load();
  }
  if (!p) return null;
  const total = p.options.reduce((a, o) => a + o.votes, 0), done = p.mine !== null;
  return (
    <section className="panel" aria-labelledby="qp">
      <h2 id="qp" className="gh">Quick poll</h2>
      <div className="px-2 pb-1">
        <p className="mb-2 font-semibold">{p.question}</p>
        {p.options.map((o) => {
          const pc = total ? Math.round((o.votes / total) * 100) : 0;
          return done ? (
            <div key={o.id} className="my-1.5"><div className="flex justify-between text-sm"><span>{o.label}{p.mine === o.id ? ' (you)' : ''}</span><b>{pc}%</b></div>
              <div className="h-2 overflow-hidden rounded-full bg-[var(--sf)]"><div className="h-full rounded-full bg-[var(--bl)] transition-all duration-700" style={{ width: `${pc}%` }} /></div></div>
          ) : (
            <button key={o.id} onClick={() => vote(o.id)} className="my-1 block w-full rounded-md border border-[var(--ln)] px-3 py-1.5 text-left text-sm font-semibold hover:bg-[var(--sf)]">{o.label}</button>
          );
        })}
        {msg && <p role="alert" className="text-xs">{msg}</p>}
        <p className="mt-1 text-xs text-[var(--mu)]">{total} vote{total === 1 ? '' : 's'} · <Link href="/polls" className="underline">More polls</Link></p>
      </div>
    </section>
  );
}
