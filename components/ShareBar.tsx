'use client';
import { useEffect, useState } from 'react';

// Share links use the page's own address, so they work on any domain.
export default function ShareBar({ title, compact = false, code }: { title: string; compact?: boolean; code?: string }) {
  const [url, setUrl] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => setUrl(location.href.split('#')[0]), []);
  const e = encodeURIComponent, t = e(title), u = e(url);
  const items: [string, string][] = [
    ['X', `https://twitter.com/intent/tweet?url=${u}&text=${t}`],
    ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${u}`],
    ['WhatsApp', `https://wa.me/?text=${t}%20${u}`],
    ['Telegram', `https://t.me/share/url?url=${u}&text=${t}`],
  ];
  const btn = 'rounded-full border border-[var(--line)] px-3 py-1.5 text-sm font-semibold hover:bg-[var(--sf)]';
  return (
    <div className={`flex flex-wrap items-center gap-2 ${compact ? '' : 'border-t border-[var(--line)] pt-4'}`} aria-label="Share">
      {!compact && <span className="mr-1 text-sm font-semibold text-[var(--mu)]">Share</span>}
      {items.map(([n, href]) => <a key={n} href={url ? href : '#'} target="_blank" rel="noopener noreferrer" className={btn}>{n}</a>)}
      <button type="button" className={btn} onClick={() => { navigator.clipboard?.writeText(code ? `${location.origin}/s/${code}` : url); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? 'Copied' : 'Copy link'}</button>
    </div>
  );
}
