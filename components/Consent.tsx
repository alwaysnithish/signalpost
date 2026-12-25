'use client';
import { useEffect, useState } from 'react';

// Records the reader's analytics choice (cookie + localStorage). Analytics collection itself arrives in a later step
// and must read this choice: declined = anonymous aggregate counts only, no persistent visitor ID.
export default function Consent() {
  const [show, setShow] = useState(false);
  useEffect(() => { try { if (!localStorage.getItem('sp_consent')) setShow(true); } catch { setShow(true); } }, []);
  function choose(v: 'accepted' | 'declined') {
    try { localStorage.setItem('sp_consent', v); } catch {}
    document.cookie = `sp_consent=${v}; path=/; max-age=31536000; samesite=lax`;
    setShow(false);
    window.dispatchEvent(new Event('sp:consent')); // lets Analytics start right away if the reader accepted
  }
  if (!show) return null;
  return (
    <div role="dialog" aria-label="Analytics choice" className="glass fixed inset-x-3 bottom-20 z-30 mx-auto max-w-xl rounded-md border border-[var(--line)] p-4 shadow-lg md:bottom-4">
      <p className="text-sm">We count readership to improve the news. Accept to let us recognise returning visitors; decline and we only keep anonymous totals. Sign-in cookies are always on.</p>
      <div className="mt-3 flex gap-2">
        <button onClick={() => choose('accepted')} className="rounded-md bg-brand px-4 py-1.5 text-sm font-semibold text-[var(--bg)]">Accept</button>
        <button onClick={() => choose('declined')} className="rounded-md border border-[var(--line)] px-4 py-1.5 text-sm">Decline</button>
      </div>
    </div>
  );
}
