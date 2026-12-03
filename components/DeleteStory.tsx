'use client';
import { useState } from 'react';

export default function DeleteStory({ id }: { id: string }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  async function del() {
    if (!confirm('Delete this draft permanently? This cannot be undone.')) return;
    setBusy(true);
    const r = await fetch(`/api/articles/${id}`, { method: 'DELETE' });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { location.href = '/studio?tab=writer'; return; }
    setBusy(false);
    setErr(j.error ?? 'Could not delete.');
  }
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" onClick={del} disabled={busy} className="rounded-full border border-[var(--er)] px-4 py-1.5 text-sm font-semibold text-[var(--er)] disabled:opacity-50">Delete draft</button>
      {err && <span role="alert" className="text-sm">{err}</span>}
    </span>
  );
}
