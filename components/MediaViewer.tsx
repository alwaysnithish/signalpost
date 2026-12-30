'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
// @ts-ignore react-dom ships no types in this project
import { createPortal } from 'react-dom';
import SecurePlayer from './SecurePlayer';
import EmbedFrame from './EmbedFrame';
import type { Media } from '@/lib/feedMedia';

// Full-screen viewer for a post's pictures and videos: arrows, keyboard, swipe, counter. Videos play with the normal player.
export default function MediaViewer({ items, start, onClose, title }: { items: Media[]; start: number; onClose: () => void; title: string }) {
  const [i, setI] = useState(start);
  const touch = useRef<number | null>(null);
  const go = useCallback((d: number) => setI((n) => Math.min(items.length - 1, Math.max(0, n + d))), [items.length]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); else if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); };
    window.addEventListener('keydown', key);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = prev; };
  }, [go, onClose]);
  const m = items[i];
  if (!m || typeof document === 'undefined') return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`${title}: ${m.kind} ${i + 1} of ${items.length}`} className="viewer" onClick={onClose}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { if (touch.current === null) return; const dx = e.changedTouches[0].clientX - touch.current; touch.current = null; if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1); }}>
      <button type="button" className="viewer-x" aria-label="Close" onClick={onClose}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
      {items.length > 1 && <span className="viewer-n" aria-hidden="true">{i + 1} / {items.length}</span>}
      <div className="viewer-stage" onClick={(e) => e.stopPropagation()}>
        {m.kind === 'embed'
          ? <div className="viewer-video"><EmbedFrame key={m.src} m={m} autoPlay /></div>
          : m.kind === 'video'
          ? <div className="viewer-video"><SecurePlayer key={m.src} src={m.src} poster={m.poster ?? undefined} label={title} autoPlay /></div>
          : <img key={m.src} src={m.src} alt={m.alt || title} draggable={false} />}
      </div>
      {i > 0 && <button type="button" className="viewer-nav left" aria-label="Previous" onClick={(e) => { e.stopPropagation(); go(-1); }}>‹</button>}
      {i < items.length - 1 && <button type="button" className="viewer-nav right" aria-label="Next" onClick={(e) => { e.stopPropagation(); go(1); }}>›</button>}
    </div>, document.body);
}
