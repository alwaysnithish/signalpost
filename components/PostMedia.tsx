'use client';
import { useEffect, useState } from 'react';
import SecurePlayer from './SecurePlayer';
import MediaViewer from './MediaViewer';
import FadeImg from './FadeImg';

const fmtDur = (s: number) => { const m = Math.floor(s / 60), x = s % 60; return s >= 3600 ? `${Math.floor(s / 3600)}:${String(m % 60).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };

// The picture or video of a post, usable right in the feed:
// - video: tap the poster and the full player opens in place (play, seek, volume, speed, 10 s skip, full screen)
// - picture: shown whole, never cropped; tap it to open it full screen
export default function PostMedia({ cover, videoId, video, secs, title }: { cover: string; videoId?: string | null; video?: string | null; secs?: number | null; title: string }) {
  const videoSrc = video ?? (videoId ? `/media/${videoId}` : null);
  const [playing, setPlaying] = useState(false);
  const [zoom, setZoom] = useState(false);

  if (videoSrc) {
    return playing ? (
      <div className="post-media"><SecurePlayer src={videoSrc} poster={cover || undefined} label={title} autoPlay /></div>
    ) : (
      <button type="button" onClick={() => setPlaying(true)} aria-label={`Play video: ${title}`} className="post-media post-poster">
        {cover ? <FadeImg src={cover.replace(/\?w=\d+/, '?w=960')} alt="" /> : <video src={`${videoSrc}#t=0.4`} preload="metadata" muted playsInline tabIndex={-1} />}
        <span className="fc-play" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg></span>
        {secs ? <span className="dur">{fmtDur(secs)}</span> : null}
      </button>
    );
  }
  return (
    <>
      <button type="button" onClick={() => setZoom(true)} aria-label={`View picture full screen: ${title}`} className="post-media post-img">
        <FadeImg src={cover.replace(/\?w=\d+/, '?w=1200')} alt="" />
      </button>
      {zoom && <MediaViewer items={[{ kind: 'image', src: cover, alt: title }]} start={0} title={title} onClose={() => setZoom(false)} />}
    </>
  );
}
