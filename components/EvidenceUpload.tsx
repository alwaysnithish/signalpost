'use client';
import { useState } from 'react';

export default function EvidenceUpload({ caseRef }: { caseRef: string }) {
  const [msg, setMsg] = useState(''), [ok, setOk] = useState(false), [busy, setBusy] = useState(false);
  async function up(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true); setMsg('');
    const r = await fetch('/api/support/evidence', { method: 'POST', body: fd });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    setOk(r.ok);
    setMsg(r.ok ? 'Evidence received. It is visible only to the review team.' : j.error ?? 'Upload failed.');
  }
  return (
    <form onSubmit={up} className="glass space-y-2 rounded-lg p-4">
      <h2 className="gh !p-0">Add evidence (PDF, JPEG or PNG, up to 10 MB)</h2>
      <input type="hidden" name="case" value={caseRef} />
      <input name="email" type="email" required placeholder="The email you used for this case" aria-label="Email" className="w-full rounded-md border border-[var(--line)] px-4 py-2" />
      <input name="file" type="file" required accept="application/pdf,image/jpeg,image/png" aria-label="Evidence file" className="block w-full text-sm" />
      <button disabled={busy} className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)] disabled:opacity-50">{busy ? 'Uploading…' : 'Upload evidence'}</button>
      {msg && <p role={ok ? 'status' : 'alert'} className="text-sm">{msg}</p>}
    </form>
  );
}
