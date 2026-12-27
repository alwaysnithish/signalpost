'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

const RATES = [1, 1.25, 1.5, 2, 0.75];
const mmss = (s: number) => { if (!isFinite(s)) return '0:00'; const m = Math.floor(s / 60), x = Math.floor(s % 60); return s >= 3600 ? `${Math.floor(s / 3600)}:${String(m % 60).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
const I = ({ d, fill }: { d: string; fill?: boolean }) => <svg width="24" height="24" viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const PLAY = 'M8 5v14l11-7z', PAUSE = 'M6 5h4v14H6zM14 5h4v14h-4z', VOL = 'M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12', MUTE = 'M11 5 6 9H3v6h3l5 4zM16 9l5 6M21 9l-5 6', FS = 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', FSX = 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5';

// The video player used in the feed, on post pages and in the Videos page.
//  - On a computer: the browser's own clean player (play, seek, volume, speed, picture-in-picture, full screen).
//  - On a phone or tablet: our own player, because the browser's phone player takes over the screen and hides everything. It has
//    tap to play or pause, double-tap to skip 10 seconds, a bar you can drag, mute, speed, full screen, and controls that fade away.
export default function SecurePlayer({ src, poster, label = 'Video', autoPlay = false }: { src: string; poster?: string; label?: string; autoPlay?: boolean }) {
  const [touch, setTouch] = useState<boolean | null>(null);
  useEffect(() => { setTouch(window.matchMedia('(pointer: coarse), (max-width: 640px)').matches); }, []);
  if (touch === null) return <div className="sp-player" style={{ aspectRatio: '16 / 9' }} />;
  return touch ? <TouchPlayer {...{ src, poster, label, autoPlay }} /> : <NativePlayer {...{ src, poster, label, autoPlay }} />;
}

type P = { src: string; poster?: string; label: string; autoPlay: boolean };

function NativePlayer({ src, poster, label, autoPlay }: P) {
  const v = useRef<HTMLVideoElement>(null);
  const [ratio, setRatio] = useState('16 / 9');
  const [wait, setWait] = useState(false);
  const [err, setErr] = useState(false);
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

function TouchPlayer({ src, poster, label, autoPlay }: P) {
  const box = useRef<HTMLDivElement>(null), v = useRef<HTMLVideoElement>(null), bar = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false), [cur, setCur] = useState(0), [dur, setDur] = useState(0), [buf, setBuf] = useState(0);
  const [muted, setMuted] = useState(false), [rate, setRate] = useState(1), [ui, setUi] = useState(true), [wait, setWait] = useState(false), [err, setErr] = useState(false);
  const [fs, setFs] = useState(false), [ratio, setRatio] = useState('16 / 9'), [skip, setSkip] = useState<{ side: 'l' | 'r'; n: number } | null>(null), [scrub, setScrub] = useState(false);
  const hide = useRef<ReturnType<typeof setTimeout>>(), last = useRef({ t: 0, x: 0 }), skipT = useRef<ReturnType<typeof setTimeout>>();

  const wake = useCallback(() => { setUi(true); clearTimeout(hide.current); hide.current = setTimeout(() => { if (v.current && !v.current.paused) setUi(false); }, 2800); }, []);
  const toggle = useCallback(() => { const el = v.current; if (!el) return; if (el.paused) el.play().catch(() => setErr(true)); else el.pause(); wake(); }, [wake]);
  const seekBy = (d: number) => { const el = v.current; if (el) el.currentTime = Math.max(0, Math.min(el.duration || 0, el.currentTime + d)); };
  useEffect(() => { if (autoPlay) v.current?.play().catch(() => {}); return () => { clearTimeout(hide.current); clearTimeout(skipT.current); }; }, [autoPlay]);
  useEffect(() => { const f = () => setFs(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);

  // One tap: show or hide the controls (play or pause when it is paused). Two quick taps on the left or right side: back or forward 10 seconds.
  function tap(e: React.PointerEvent) {
    if ((e.target as HTMLElement).closest('[data-ctl]')) return;
    const r = box.current!.getBoundingClientRect(), x = e.clientX - r.left, now = Date.now();
    const side = x < r.width / 3 ? 'l' : x > (r.width * 2) / 3 ? 'r' : null;
    if (side && now - last.current.t < 320 && Math.abs(x - last.current.x) < 80) {
      seekBy(side === 'r' ? 10 : -10);
      setSkip((s) => ({ side, n: s && s.side === side ? s.n + 10 : 10 })); clearTimeout(skipT.current); skipT.current = setTimeout(() => setSkip(null), 700);
      last.current = { t: now, x }; wake(); return;
    }
    last.current = { t: now, x };
    setTimeout(() => { if (Date.now() - last.current.t >= 300) { if (v.current?.paused) toggle(); else if (ui) setUi(false); else wake(); } }, 310);
  }
  function seekTo(clientX: number) { const r = bar.current!.getBoundingClientRect(), p = Math.min(1, Math.max(0, (clientX - r.left) / r.width)); if (v.current && dur) { v.current.currentTime = p * dur; setCur(p * dur); } }
  async function fullscreen() {
    const el = box.current as (HTMLDivElement & { webkitRequestFullscreen?: () => void }) | null, vid = v.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    try { if (document.fullscreenElement) await document.exitFullscreen(); else if (el?.requestFullscreen) { await el.requestFullscreen(); (screen.orientation as unknown as { lock?: (o: string) => Promise<void> })?.lock?.('landscape').catch(() => {}); } else vid?.webkitEnterFullscreen?.(); } catch { vid?.webkitEnterFullscreen?.(); }
  }
  const key = (e: React.KeyboardEvent) => { if (e.key === ' ' || e.key === 'k') { e.preventDefault(); toggle(); } else if (e.key === 'ArrowRight') { seekBy(5); wake(); } else if (e.key === 'ArrowLeft') { seekBy(-5); wake(); } else if (e.key === 'm') setMuted((m) => !m); else if (e.key === 'f') fullscreen(); };
  const pct = dur ? (cur / dur) * 100 : 0;

  return (
    <div ref={box} className={`tplay ${ui || !playing ? 'ui' : ''} ${fs ? 'fs' : ''}`} style={{ aspectRatio: fs ? undefined : ratio }} tabIndex={0} role="group" aria-label={label} onKeyDown={key} onPointerDown={tap} onContextMenu={(e) => e.preventDefault()}>
      <video ref={v} src={src} poster={poster} playsInline preload="metadata" muted={muted} disableRemotePlayback controlsList="nodownload noremoteplayback" aria-label={label}
        onLoadedMetadata={(e) => { const { videoWidth: w, videoHeight: h, duration } = e.currentTarget; if (w && h) setRatio(`${w} / ${h}`); setDur(duration); }}
        onTimeUpdate={(e) => { if (!scrub) setCur(e.currentTarget.currentTime); const b = e.currentTarget.buffered; if (b.length) setBuf(b.end(b.length - 1)); }}
        onPlay={() => { setPlaying(true); wake(); }} onPause={() => { setPlaying(false); setUi(true); }} onEnded={() => { setPlaying(false); setUi(true); }}
        onWaiting={() => setWait(true)} onPlaying={() => setWait(false)} onCanPlay={() => setWait(false)} onError={() => setErr(true)} />
      {skip && <span className={`tp-skip ${skip.side}`} aria-hidden="true">{skip.side === 'r' ? '' : ''}{skip.side === 'r' ? `+${skip.n}s ▶▶` : `◀◀ −${skip.n}s`}</span>}
      {wait && !err && <span className="sp-spin" role="status" aria-label="Loading video" />}
      {!playing && !wait && !err && <button data-ctl type="button" className="tp-big" aria-label="Play" onClick={toggle}><I d={PLAY} fill /></button>}
      {err && <p role="alert" className="sp-err">This video could not be played. Please try again later.</p>}
      <div data-ctl className="tp-bar" onPointerDown={wake}>
        <div ref={bar} className={`tp-seek ${scrub ? 'on' : ''}`} role="slider" aria-label="Seek" aria-valuemin={0} aria-valuemax={Math.round(dur)} aria-valuenow={Math.round(cur)} aria-valuetext={`${mmss(cur)} of ${mmss(dur)}`} tabIndex={0}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setScrub(true); seekTo(e.clientX); }} onPointerMove={(e) => { if (scrub) seekTo(e.clientX); }} onPointerUp={() => setScrub(false)} onPointerCancel={() => setScrub(false)}>
          <span className="tp-track"><i className="tp-buf" style={{ width: `${dur ? (buf / dur) * 100 : 0}%` }} /><i className="tp-fill" style={{ width: `${pct}%` }} /></span>
          <span className="tp-knob" style={{ left: `${pct}%` }} />
        </div>
        <div className="tp-row">
          <button type="button" aria-label={playing ? 'Pause' : 'Play'} onClick={toggle}><I d={playing ? PAUSE : PLAY} fill /></button>
          <span className="tp-time">{mmss(cur)} <small>/ {mmss(dur)}</small></span>
          <span className="flex-1" />
          <button type="button" className="tp-rate" aria-label={`Speed ${rate}×. Tap to change`} onClick={() => { const n = RATES[(RATES.indexOf(rate) + 1) % RATES.length]; setRate(n); if (v.current) v.current.playbackRate = n; wake(); }}>{rate}×</button>
          <button type="button" aria-label={muted ? 'Unmute' : 'Mute'} onClick={() => { setMuted((m) => !m); wake(); }}><I d={muted ? MUTE : VOL} /></button>
          <button type="button" aria-label={fs ? 'Exit full screen' : 'Full screen'} onClick={fullscreen}><I d={fs ? FSX : FS} /></button>
        </div>
      </div>
    </div>
  );
}
