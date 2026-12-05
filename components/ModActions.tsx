'use client';
import { useState } from 'react';
export default function ModActions({ id }: { id: string }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  async function run(action: 'approve' | 'remove') {
    setBusy(true);
    const r = await fetch('/api/comments/moderate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ comment_id: id, action }) });
    if (r.ok) location.reload(); else { setBusy(false); setErr('Failed.'); }
  }
  const b = 'rounded-full border border-[var(--line)] px-4 py-1.5 text-sm font-semibold hover:bg-[var(--soft)] disabled:opacity-50';
  return <div className="mt-2 flex gap-2"><button disabled={busy} onClick={() => run('approve')} className={b}>Approve</button><button disabled={busy} onClick={() => run('remove')} className={b}>Remove</button>{err && <span role="alert" className="text-sm">{err}</span>}</div>;
}
