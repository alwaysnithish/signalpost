'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

const fmt = (s: number) => { if (!isFinite(s)) return '0:00'; const m = Math.floor(s / 60), x = Math.floor(s % 60); return `${m}:${String(x).padStart(2, '0')}`; };
let active: HTMLVideoElement | null = null; // only one video plays at a time

// Video player with its own controls, like the big platforms: no download button, no right-click "save video",
// no picture-in-picture or casting handoff, keyboard shortcuts (space/k, arrows, m, f) and playback speed.
export default function SecurePlayer({ src, poster, label = 'Video' }: { src: string; poster?: string; label?: string }) {
  const box = useRef<HTMLDivElement>(null), v = useRef<HTMLVideoElement>(null), hide = useRef<ReturnType<typeof setTimeout>>();
  const [playing, setPlaying] = useState(false), [cur, setCur] = useState(0), [dur, setDur] = useState(0), [buf, setBuf] = useState(0);
  const [muted, setMuted] = useState(false), [wait, setWait] = useState(false), [ui, setUi] = useState(true), [rate, setRate] = useState(1), [menu, setMenu] = useState(false), [err, setErr] = useState(false);

  const poke = useCallback(() => { setUi(true); clearTimeout(hide.current); hide.current = setTimeout(() => { if (v.current && !v.current.paused) { setUi(false); setMenu(false); } }, 2800); }, []);
  const toggle = useCallback(() => { const el = v.current; if (!el) return; if (el.paused) { if (active && active !== el) active.pause(); active = el; el.play().catch(() => setErr(true)); } else el.pause(); poke(); }, [poke]);
  const seek = (t: number) => { if (v.current) v.current.currentTime = Math.max(0, Math.min(dur || 0, t)); };
  const full = () => { const b = box.current; if (!b) return; if (document.fullscreenElement) document.exitFullscreen(); else (b.requestFullscreen?.() ?? (v.current as any)?.webkitEnterFullscreen?.()); };
  useEffect(() => () => clearTimeout(hide.current), []);

  const key = (e: React.KeyboardEvent) => {
    if (e.key === ' ' || e.key === 'k') { e.preventDefault(); toggle(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); seek(cur + 5); poke(); } else if (e.key === 'ArrowLeft') { e.preventDefault(); seek(cur - 5); poke(); }
    else if (e.key === 'm') { if (v.current) v.current.muted = !v.current.muted; } else if (e.key === 'f') full();
  };
  const btn = 'grid h-9 w-9 place-items-center rounded hover:bg-white/20 focus-visible:outline-white';
  const pct = dur ? (cur / dur) * 100 : 0;
  return (
    <div ref={box} tabIndex={0} role="group" aria-label={label} onKeyDown={key} onMouseMove={poke} onTouchStart={poke} onContextMenu={(e) => e.preventDefault()}
      className="group relative aspect-video w-full select-none overflow-hidden rounded-md bg-black text-white outline-none" style={{ WebkitTouchCallout: 'none' }}>
      <video ref={v} src={src} poster={poster} playsInline preload="metadata" controlsList="nodownload noremoteplayback" disablePictureInPicture disableRemotePlayback
        draggable={false} onContextMenu={(e) => e.preventDefault()} onClick={toggle}
        onPlay={() => setPlaying(true)} onPause={() => { setPlaying(false); setUi(true); }} onEnded={() => { setPlaying(false); setUi(true); }}
        onTimeUpdate={(e) => { setCur(e.currentTarget.currentTime); const b = e.currentTarget.buffered; if (b.length) setBuf(b.end(b.length - 1)); }}
        onLoadedMetadata={(e) => setDur(e.currentTarget.duration)} onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
        onWaiting={() => setWait(true)} onCanPlay={() => setWait(false)} onPlaying={() => setWait(false)} onError={() => setErr(true)}
        className="h-full w-full object-contain" />
      {err && <p role="alert" className="absolute inset-0 grid place-items-center bg-black/80 p-4 text-center text-sm">This video could not be played.</p>}
      {wait && !err && <span aria-label="Loading" className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 animate-spin rounded-full border-4 border-white/30 border-t-white" />}
      {!playing && !err && !wait && (
        <button type="button" aria-label="Play video" onClick={toggle} className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/60 hover:bg-black/80">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
        </button>
      )}
      <div className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-2 pb-1.5 pt-8 transition-opacity ${ui ? 'opacity-100' : 'pointer-events-none opacity-0'}`}>
        <div className="relative mx-1 mb-1 h-4">
          <div className="absolute left-0 right-0 top-1/2 h-1 -translate-y-1/2 rounded bg-white/25"><div className="h-full rounded bg-white/40" style={{ width: `${dur ? (buf / dur) * 100 : 0}%` }} /><div className="absolute left-0 top-0 h-full rounded bg-[var(--bl,#4c7bd8)]" style={{ width: `${pct}%`, background: '#e5484d' }} /></div>
          <input type="range" min={0} max={dur || 0} step="0.1" value={cur} aria-label="Seek" onChange={(e) => seek(Number(e.target.value))} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </div>
        <div className="flex items-center gap-1 text-sm">
          <button type="button" className={btn} onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg> : <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>}
          </button>
          <button type="button" className={btn} onClick={() => { if (v.current) v.current.muted = !v.current.muted; }} aria-label={muted ? 'Unmute' : 'Mute'}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z" />{muted ? <path d="m16 9 5 6m0-6-5 6" /> : <path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" />}</svg>
          </button>
          <span className="ml-1 tabular-nums">{fmt(cur)} / {fmt(dur)}</span>
          <span className="flex-1" />
          <div className="relative">
            <button type="button" className={`${btn} !w-auto px-2 text-xs font-semibold`} onClick={() => setMenu((m) => !m)} aria-label="Playback speed" aria-expanded={menu}>{rate}×</button>
            {menu && <div role="menu" className="absolute bottom-10 right-0 rounded bg-black/90 py-1 text-sm">{[0.5, 0.75, 1, 1.25, 1.5, 2].map((r) => <button key={r} role="menuitemradio" aria-checked={r === rate} className="block w-full px-4 py-1 text-left hover:bg-white/20" onClick={() => { if (v.current) v.current.playbackRate = r; setRate(r); setMenu(false); }}>{r === rate ? '✓ ' : ''}{r}×</button>)}</div>}
          </div>
          <button type="button" className={btn} onClick={full} aria-label="Full screen"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg></button>
        </div>
      </div>
    </div>
  );
}
