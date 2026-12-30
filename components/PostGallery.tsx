'use client';
import { useState } from 'react';
import PostMedia from './PostMedia';
import FadeImg from './FadeImg';
import EmbedFrame from './EmbedFrame';
import MediaViewer from './MediaViewer';
import type { Media } from '@/lib/feedMedia';

const PLAY = <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>;

// The pictures and videos of a post, the way a timeline shows them:
//   1 item  : full width, picture shown whole / video plays in place
//   2 to 4  : side by side in a grid (two across; with three, one tall picture and two small ones; four makes a square of four)
//   5 or more: the first four, with "+N" on the last one
// Tapping any item opens the viewer, where you swipe or use the arrows to see them all.
export default function PostGallery({ items, title }: { items: Media[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!items.length) return null;
  if (items.length === 1 && items[0].kind === 'embed') return <div className="post-media post-embed"><EmbedFrame m={items[0]} /></div>;
  if (items.length === 1) {
    const m = items[0];
    return <PostMedia cover={m.kind === 'video' ? m.poster ?? '' : m.src} video={m.kind === 'video' ? m.src : null} secs={m.secs} title={title} />;
  }
  const shown = items.slice(0, 4), more = items.length - 4;
  return (
    <>
      <div className={`gal gal-${shown.length}`} role="group" aria-label={`${items.length} pictures and videos`}>
        {shown.map((m, k) => (
          <button key={m.src} type="button" className="gal-cell" onClick={() => setOpen(k)} aria-label={`${m.kind === 'image' ? 'Open picture' : m.kind === 'embed' ? `Open ${m.provider ?? 'embed'}` : 'Play video'} ${k + 1} of ${items.length}`}>
            {m.kind === 'embed'
              ? (m.thumb ? <FadeImg src={m.thumb} alt="" /> : <span className="gal-embed"><b>{m.provider}</b></span>)
              : m.kind === 'video' && !m.poster
                ? <video src={`${m.src}#t=0.4`} preload="metadata" muted playsInline tabIndex={-1} />
                : <FadeImg src={m.kind === 'video' ? m.poster! : m.src} alt="" />}
            {m.kind !== 'image' && <span className="gal-play">{PLAY}</span>}
            {more > 0 && k === 3 && <span className="gal-more">+{more}</span>}
          </button>
        ))}
      </div>
      {open !== null && <MediaViewer items={items} start={open} title={title} onClose={() => setOpen(null)} />}
    </>
  );
}
