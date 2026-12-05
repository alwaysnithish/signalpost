'use client';
import { useState } from 'react';

const LABEL: Record<string, string> = { submit: 'Submit for review', return: 'Return to writer', approve: 'Approve', schedule: 'Schedule', publish: 'Publish now', withdraw: 'Withdraw', remove: 'Remove' ,  reinstate: 'Reinstate', reopen: 'Reopen as draft'};
const btn = 'rounded-full border border-[var(--line)] px-4 py-1.5 text-sm font-semibold hover:bg-[var(--soft)] disabled:opacity-50';

export default function StudioActions({ id, actions }: { id: string; actions: string[] }) {
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [at, setAt] = useState('');
  async function run(action: string) {
    if (action === 'remove' && !confirm('Remove this story? It will stop being public.')) return;
    if (action === 'schedule' && !at) { setMsg('Pick a date and time first (your local time).'); return; }
    setBusy(true); setMsg('');
    const r = await fetch(`/api/articles/${id}/transition`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action, at: at ? new Date(at).toISOString() : undefined }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) location.reload(); else setMsg(j.error ?? 'Something went wrong.');
  }
  if (!actions.length) return <p className="text-sm text-[var(--muted)]">No actions available for you on this story right now.</p>;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {actions.includes('schedule') && <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} aria-label="Schedule time" className="rounded-md border border-[var(--line)] px-3 py-1.5 text-sm" />}
        {actions.map((a) => (
          <button key={a} disabled={busy} onClick={() => run(a)} className={a === 'publish' || a === 'approve' || a === 'submit' ? btn + ' !border-transparent !bg-brand !text-[var(--bg)]' : btn}>{LABEL[a]}</button>
        ))}
      </div>
      {msg && <p role="alert" className="mt-2 text-sm">{msg}</p>}
    </div>
  );
}

