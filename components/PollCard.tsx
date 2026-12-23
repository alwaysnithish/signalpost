'use client';
import { useCallback, useEffect, useState } from 'react';

type P = { id: string; question: string; closes_at: string | null; closed: boolean; options: { id: number; label: string; votes: number }[]; mine: number | null };

// A poll inside a post. Tap an option to vote; results show straight after.
export default function PollCard({ id }: { id: string }) {
  const [p, setP] = useState<P | null | undefined>(undefined);
  const [signedIn, setSignedIn] = useState(false);
  const [msg, setMsg] = useState('');
  const load = useCallback(() => fetch(`/api/polls?id=${id}`, { cache: 'no-store' }).then((r) => r.json()).then((j) => { setP((j.polls as P[])[0] ?? null); setSignedIn(!!j.signedIn); }).catch(() => setP(null)), [id]);
  useEffect(() => { load(); }, [load]);
  async function vote(option_id: number) {
    if (!signedIn) { location.href = '/login'; return; }
    const r = await fetch('/api/polls', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ poll_id: id, option_id }) });
    setMsg(r.ok ? '' : (await r.json().catch(() => ({}))).error ?? 'Could not vote.');
    load();
  }
  if (p === undefined) return <div className="sk" style={{ height: 150, borderRadius: 14 }} />;
  if (p === null) return null;
  const total = p.options.reduce((a, o) => a + o.votes, 0), results = p.mine !== null || p.closed;
  return (
    <section className="poll-card" aria-label={`Poll: ${p.question}`}>
      <h3 className="poll-q">{p.question}</h3>
      {p.options.map((o) => {
        const pc = total ? Math.round((o.votes / total) * 100) : 0;
        return results ? (
          <div key={o.id} className="poll-row" data-mine={p.mine === o.id}>
            <span className="poll-bar" style={{ width: `${pc}%` }} />
            <span className="poll-label">{o.label}{p.mine === o.id ? ' ✓' : ''}</span><b className="poll-pc">{pc}%</b>
          </div>
        ) : (
          <button key={o.id} type="button" onClick={() => vote(o.id)} className="poll-opt">{o.label}</button>
        );
      })}
      <p className="poll-meta">{total} vote{total === 1 ? '' : 's'}{p.closed ? ' · closed' : p.closes_at ? ` · closes ${new Date(p.closes_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''}{!signedIn && !p.closed ? ' · sign in to vote' : ''}</p>
      {msg && <p role="alert" className="poll-meta">{msg}</p>}
    </section>
  );
}
