'use client';
import { useEffect, useRef, useState } from 'react';

// The video player used in the feed, on post pages and in the Videos page. It is the browser's own player, the same clean controls you see in
// Video tools: play and pause, a seek bar, volume, speed, picture-in-picture and full screen, all with keyboard and touch support.
// Added on top: it keeps the video's own shape (no black bars, no cropping), shows a spinner while buffering, and says so when a file cannot play.
export default function SecurePlayer({ src, poster, label = 'Video', autoPlay = false }: { src: string; poster?: string; label?: string; autoPlay?: boolean }) {
  const v = useRef<HTMLVideoElement>(null);
  const [ratio, setRatio] = useState('16 / 9');
  const [wait, setWait] = useState(false);
  const [err, setErr] = useState(false);

  // Started from a poster in the feed: begin playing straight away (the tap on the poster counts as the user's permission).
  useEffect(() => { if (autoPlay) v.current?.play().catch(() => {}); }, [autoPlay]);

  return (
    <div className="sp-player" style={{ aspectRatio: ratio }}>
      <video ref={v} src={src} poster={poster} controls playsInline preload="metadata" aria-label={label}
        controlsList="nodownload noremoteplayback" disableRemotePlayback onContextMenu={(e) => e.preventDefault()}
        onLoadedMetadata={(e) => { const { videoWidth: w, videoHeight: h } = e.currentTarget; if (w && h) setRatio(`${w} / ${h}`); }}
        onWaiting={() => setWait(true)} onPlaying={() => setWait(false)} onCanPlay={() => setWait(false)} onError={() => setErr(true)} />
      {wait && !err && <span className="sp-spin" role="status" aria-label="Loading video" />}
      {err && <p role="alert" className="sp-err">This video could not be played. Please try again later.</p>}
    </div>
  );
}
