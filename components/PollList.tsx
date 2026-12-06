'use client';
import { useCallback, useEffect, useState } from 'react';

type P = { id: string; public_id?: number; question: string; closes_at: string | null; closed: boolean; options: { id: number; label: string; votes: number }[]; mine: number | null };

export default function PollList({ only }: { only?: string }) {
  const [polls, setPolls] = useState<P[] | null>(null), [signedIn, setSignedIn] = useState(false), [msg, setMsg] = useState('');
  const load = useCallback(() => fetch('/api/polls').then((r) => r.json()).then((j) => { setPolls(only ? (j.polls as P[]).filter((x) => String(x.public_id) === only) : j.polls); setSignedIn(j.signedIn); }).catch(() => setMsg('Polls could not load.')), []);
  useEffect(() => { load(); }, [load]);
  async function vote(poll_id: string, option_id: number) {
    if (!signedIn) { location.href = '/login'; return; }
    const r = await fetch('/api/polls', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ poll_id, option_id }) });
    if (!r.ok) setMsg((await r.json().catch(() => ({}))).error ?? 'Could not vote.'); else setMsg('');
    load();
  }
  if (polls === null) return msg ? <p role="alert" className="glass rounded-md p-4">{msg}</p> : <div className="skeleton h-40 rounded-lg" />;
  if (!polls.length) return <p className="glass rounded-md p-4">No polls right now.</p>;
  return (
    <div className="space-y-3">
      {msg && <p role="alert" className="glass rounded-md p-3">{msg}</p>}
      {polls.map((p) => {
        const total = p.options.reduce((a, o) => a + o.votes, 0), showResults = p.mine !== null || p.closed;
        return (
          <section key={p.id} className="fc" aria-label={p.question}>
            <h2 className="headline mb-2 text-lg font-bold">{p.question}</h2>
            {p.public_id && <button type="button" className="mb-2 text-xs font-semibold text-[var(--mu)] underline" onClick={() => navigator.clipboard?.writeText(`${location.origin}/s/P${p.public_id!.toString(36)}`)}>Copy link</button>}
            {p.options.map((o) => {
              const pc = total ? Math.round((o.votes / total) * 100) : 0;
              return showResults ? (
                <div key={o.id} className="my-2"><div className="flex justify-between text-sm"><span>{o.label}{p.mine === o.id ? ' (your vote)' : ''}</span><b>{pc}%</b></div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-[var(--soft)]"><div className="h-full rounded-full bg-brand transition-all duration-700" style={{ width: `${pc}%` }} /></div></div>
              ) : (
                <button key={o.id} onClick={() => vote(p.id, o.id)} className="my-1 block w-full rounded-md border border-[var(--line)] px-4 py-2 text-left font-semibold hover:bg-[var(--soft)]">{o.label}</button>
              );
            })}
            <p className="mt-2 text-sm text-[var(--muted)]">{total} vote{total === 1 ? '' : 's'}{p.closed ? ' · closed' : p.closes_at ? ` · closes ${new Date(p.closes_at).toLocaleDateString('en-IN')}` : ''}{!signedIn && !p.closed ? ' · sign in to vote' : ''}</p>
          </section>
        );
      })}
    </div>
  );
}
