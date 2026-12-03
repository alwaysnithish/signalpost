'use client';
import { useState } from 'react';

export default function HideButton({ articleId }: { articleId: string }) {
  const [gone, setGone] = useState(false), [err, setErr] = useState('');
  if (gone) return null;
  async function hide() {
    const r = await fetch('/api/hide', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ article_id: articleId }) });
    if (r.status === 401) { location.href = '/login'; return; }
    if (r.ok) setGone(true); else setErr('Could not update your feed.');
  }
  return (
    <>
      <button type="button" onClick={hide} aria-label="Not interested in this story" className="rounded-full px-3 py-1.5 text-sm text-[var(--mu)] hover:bg-[var(--sf)]">Hide</button>
      {err && <span role="alert" className="sr-only">{err}</span>}
    </>
  );
}
