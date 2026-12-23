'use client';
import { useEffect, useRef, useState } from 'react';
import { SocialIcon } from './SocialIcons';

const SHARE = 'M4 12v8h16v-8M12 3v13M7 8l5-5 5 5';
const COPY = 'M9 9h10v10H9zM5 15V5h10';

// One share icon. Tap it and a small menu opens: X, Facebook, WhatsApp, Telegram, Copy link (and "More" where the phone has its own share sheet).
// `href` is the post's own path; `code` gives the permanent short link. With neither, the current page is shared.
export default function ShareMenu({ title, href, code, label = true, className = '' }: { title: string; href?: string; code?: string; label?: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [url, setUrl] = useState('');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setUrl(code ? `${location.origin}/s/${code}` : href ? location.origin + href : location.href.split('#')[0]);
    const away = (e: Event) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open, code, href]);

  const e = encodeURIComponent, t = e(title), u = e(url);
  const items: [string, 'x' | 'facebook' | 'whatsapp' | 'telegram', string][] = [
    ['X', 'x', `https://twitter.com/intent/tweet?url=${u}&text=${t}`],
    ['Facebook', 'facebook', `https://www.facebook.com/sharer/sharer.php?u=${u}`],
    ['WhatsApp', 'whatsapp', `https://wa.me/?text=${t}%20${u}`],
    ['Telegram', 'telegram', `https://t.me/share/url?url=${u}&text=${t}`],
  ];
  const row = 'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] font-medium hover:bg-[var(--sf)]';
  return (
    <div ref={box} className={`relative inline-block ${className}`}>
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[13px] text-[var(--mu)] transition hover:bg-[var(--sf)] active:scale-95">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={SHARE} /></svg>
        {label && <><span className="hidden sm:inline">Share</span><span className="sr-only sm:hidden">Share</span></>}
      </button>
      {open && (
        <div role="menu" aria-label="Share" className="share-pop">
          {items.map(([n, k, h]) => (
            <a key={n} role="menuitem" href={h} target="_blank" rel="noopener noreferrer" className={row} onClick={() => setOpen(false)}>
              <span className="grid h-7 w-7 place-items-center rounded-full bg-[var(--sf)] text-[var(--tx)]"><SocialIcon k={k} /></span>{n}
            </a>
          ))}
          <button type="button" role="menuitem" className={row} onClick={() => { navigator.clipboard?.writeText(url); setCopied(true); setTimeout(() => { setCopied(false); setOpen(false); }, 1100); }}>
            <span className="grid h-7 w-7 place-items-center rounded-full bg-[var(--sf)]"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={COPY} /></svg></span>
            {copied ? 'Link copied' : 'Copy link'}
          </button>
          {typeof navigator !== 'undefined' && 'share' in navigator && (
            <button type="button" role="menuitem" className={row} onClick={() => { navigator.share({ url, title }).catch(() => {}); setOpen(false); }}>
              <span className="grid h-7 w-7 place-items-center rounded-full bg-[var(--sf)] text-sm font-bold">…</span>More
            </button>
          )}
        </div>
      )}
    </div>
  );
}
