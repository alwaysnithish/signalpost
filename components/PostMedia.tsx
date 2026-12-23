'use client';
import { useEffect, useState } from 'react';
import SecurePlayer from './SecurePlayer';

const fmtDur = (s: number) => { const m = Math.floor(s / 60), x = s % 60; return s >= 3600 ? `${Math.floor(s / 3600)}:${String(m % 60).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };

// The picture or video of a post, usable right in the feed:
// - video: tap the poster and the full player opens in place (play, seek, volume, speed, 10 s skip, full screen)
// - picture: shown whole, never cropped; tap it to open it full screen
export default function PostMedia({ cover, videoId, secs, title }: { cover: string; videoId?: string | null; secs?: number | null; title: string }) {
  const [playing, setPlaying] = useState(false);
  const [zoom, setZoom] = useState(false);
  useEffect(() => {
    if (!zoom) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setZoom(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [zoom]);

  if (videoId) {
    return playing ? (
      <div className="post-media"><SecurePlayer src={`/media/${videoId}`} poster={cover} label={title} autoPlay /></div>
    ) : (
      <button type="button" onClick={() => setPlaying(true)} aria-label={`Play video: ${title}`} className="post-media post-poster">
        <img src={cover.replace(/\?w=\d+/, '?w=960')} alt="" loading="lazy" decoding="async" onLoad={(e) => e.currentTarget.classList.add('ready')} />
        <span className="fc-play" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg></span>
        {secs ? <span className="dur">{fmtDur(secs)}</span> : null}
      </button>
    );
  }
  return (
    <>
      <button type="button" onClick={() => setZoom(true)} aria-label={`View picture full screen: ${title}`} className="post-media post-img">
        <img src={cover.replace(/\?w=\d+/, '?w=1200')} alt="" loading="lazy" decoding="async" onLoad={(e) => e.currentTarget.classList.add('ready')} />
      </button>
      {zoom && (
        <div role="dialog" aria-modal="true" aria-label="Picture" className="lightbox" onClick={() => setZoom(false)}>
          <button type="button" aria-label="Close" className="lightbox-x" onClick={() => setZoom(false)}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
          <img src={cover.replace(/\?w=\d+/, '?w=2000')} alt={title} onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </>
  );
}
