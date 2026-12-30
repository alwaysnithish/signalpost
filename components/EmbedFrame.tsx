'use client';
import { useState } from 'react';
import FadeImg from './FadeImg';
import type { Media } from '@/lib/feedMedia';

// An embed from another site, shown where a picture or video would be. YouTube shows its thumbnail first and loads the player when tapped
// (lighter for the page and better for the reader's privacy); every other provider loads in place, only when it comes near the screen.
export default function EmbedFrame({ m, autoPlay = false }: { m: Media; autoPlay?: boolean }) {
  const [on, setOn] = useState(!m.thumb || autoPlay);
  const tall = !!m.height;
  const src = on && m.thumb ? `${m.src}${m.src.includes('?') ? '&' : '?'}autoplay=1&rel=0` : m.src;
  return (
    <div className={`embed-frame ${tall ? 'tall' : ''}`} style={tall ? { height: m.height } : { aspectRatio: '16 / 9' }}>
      {on ? (
        <iframe src={src} title={m.alt || m.provider || 'Embedded content'} loading="lazy" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox allow-forms"
          allow="fullscreen; encrypted-media; picture-in-picture; clipboard-write" />
      ) : (
        <button type="button" className="embed-facade" onClick={() => setOn(true)} aria-label={`Play ${m.provider ?? 'video'}`}>
          <FadeImg src={m.thumb!} alt="" />
          <span className="fc-play" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg></span>
        </button>
      )}
    </div>
  );
}
