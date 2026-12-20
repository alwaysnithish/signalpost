'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

const fmt = (s: number) => { if (!isFinite(s)) return '0:00'; const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = Math.floor(s % 60); return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
let active: HTMLVideoElement | null = null; // only one video plays at a time

// Video player with its own controls, built like the big platforms: no download button, no right-click "save video",
// no picture-in-picture or casting handoff. Portrait clips keep their shape, double-tap skips 10 seconds, and there are keyboard shortcuts.
export default function SecurePlayer({ src, poster, label = 'Video', autoPlay = false }: { src: string; poster?: string; label?: string; autoPlay?: boolean }) {
  const box = useRef<HTMLDivElement>(null), v = useRef<HTMLVideoElement>(null), seekBar = useRef<HTMLDivElement>(null), hide = useRef<ReturnType<typeof setTimeout>>(), flash = useRef<ReturnType<typeof setTimeout>>();
  const [playing, setPlaying] = useState(false), [cur, setCur] = useState(0), [dur, setDur] = useState(0), [buf, setBuf] = useState(0), [ratio, setRatio] = useState(16 / 9);
  const [muted, setMuted] = useState(false), [vol, setVol] = useState(1), [wait, setWait] = useState(false), [ui, setUi] = useState(true), [rate, setRate] = useState(1), [menu, setMenu] = useState(false), [err, setErr] = useState(false);
  const [ended, setEnded] = useState(false), [skip, setSkip] = useState<'back' | 'fwd' | null>(null), [hover, setHover] = useState<{ x: number; t: number } | null>(null), [started, setStarted] = useState(false);

  const poke = useCallback(() => { setUi(true); clearTimeout(hide.current); hide.current = setTimeout(() => { if (v.current && !v.current.paused) { setUi(false); setMenu(false); } }, 2800); }, []);
  const toggle = useCallback(() => {
    const el = v.current; if (!el) return;
    if (el.paused || el.ended) { if (active && active !== el) active.pause(); active = el; if (el.ended) el.currentTime = 0; el.play().catch(() => setErr(true)); } else el.pause();
    setStarted(true); poke();
  }, [poke]);
  const seek = useCallback((t: number) => { if (v.current) v.current.currentTime = Math.max(0, Math.min(v.current.duration || 0, t)); }, []);
  const jump = (d: number) => { seek((v.current?.currentTime ?? 0) + d); setSkip(d < 0 ? 'back' : 'fwd'); clearTimeout(flash.current); flash.current = setTimeout(() => setSkip(null), 600); poke(); };
  const full = () => { const b = box.current; if (!b) return; if (document.fullscreenElement) document.exitFullscreen(); else (b.requestFullscreen?.() ?? (v.current as any)?.webkitEnterFullscreen?.()); };
  useEffect(() => () => { clearTimeout(hide.current); clearTimeout(flash.current); }, []);
  // Started from a poster in the feed: begin playing straight away.
  useEffect(() => { if (autoPlay) toggle(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // One tap toggles play; a second tap on the left or right third skips 10 seconds (like a phone video app).
  const lastTap = useRef(0);
  const tap = (e: React.MouseEvent) => {
    const r = box.current!.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, now = Date.now();
    if (now - lastTap.current < 320 && (x < 0.33 || x > 0.67)) { lastTap.current = 0; jump(x < 0.33 ? -10 : 10); return; }
    lastTap.current = now;
    setTimeout(() => { if (lastTap.current === now) toggle(); }, 330);
  };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === ' ' || e.key === 'k') { e.preventDefault(); toggle(); }
    else if (e.key === 'ArrowRight' || e.key === 'l') { e.preventDefault(); jump(e.key === 'l' ? 10 : 5); } else if (e.key === 'ArrowLeft' || e.key === 'j') { e.preventDefault(); jump(e.key === 'j' ? -10 : -5); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (v.current) v.current.volume = Math.min(1, v.current.volume + 0.1); } else if (e.key === 'ArrowDown') { e.preventDefault(); if (v.current) v.current.volume = Math.max(0, v.current.volume - 0.1); }
    else if (e.key === 'm') { if (v.current) v.current.muted = !v.current.muted; } else if (e.key === 'f') full();
  };
  const onBarMove = (e: React.MouseEvent) => { const r = seekBar.current!.getBoundingClientRect(), p = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); setHover({ x: p * 100, t: p * dur }); };
  const btn = 'grid h-10 w-10 place-items-center rounded-full hover:bg-white/20 focus-visible:outline-white';
  const pct = dur ? (cur / dur) * 100 : 0, portrait = ratio < 1;
  return (
    <div ref={box} tabIndex={0} role="group" aria-label={label} onKeyDown={key} onMouseMove={poke} onTouchStart={poke} onContextMenu={(e) => e.preventDefault()}
      className="group relative mx-auto select-none overflow-hidden rounded-xl bg-black text-white outline-none"
      style={{ aspectRatio: String(ratio), maxHeight: '78vh', width: portrait ? `min(100%, calc(78vh * ${ratio}))` : '100%', WebkitTouchCallout: 'none' }}>
      <video ref={v} src={src} poster={poster} playsInline preload="metadata" controlsList="nodownload noremoteplayback" disablePictureInPicture disableRemotePlayback draggable={false}
        onContextMenu={(e) => e.preventDefault()} onClick={tap}
        onPlay={() => { setPlaying(true); setEnded(false); setStarted(true); }} onPause={() => { setPlaying(false); setUi(true); }} onEnded={() => { setPlaying(false); setEnded(true); setUi(true); }}
        onTimeUpdate={(e) => { setCur(e.currentTarget.currentTime); const b = e.currentTarget.buffered; if (b.length) setBuf(b.end(b.length - 1)); }}
        onLoadedMetadata={(e) => { const el = e.currentTarget; setDur(el.duration); if (el.videoWidth && el.videoHeight) setRatio(el.videoWidth / el.videoHeight); }}
        onVolumeChange={(e) => { setMuted(e.currentTarget.muted); setVol(e.currentTarget.volume); }}
        onWaiting={() => setWait(true)} onCanPlay={() => setWait(false)} onPlaying={() => setWait(false)} onError={() => setErr(true)}
        className="h-full w-full object-contain" />
      {err && <p role="alert" className="absolute inset-0 grid place-items-center bg-black/80 p-4 text-center text-sm">This video could not be played.</p>}
      {wait && !err && playing && <span aria-label="Loading" className="absolute left-1/2 top-1/2 h-11 w-11 -translate-x-1/2 -translate-y-1/2 animate-spin rounded-full border-4 border-white/30 border-t-white" />}
      {skip && <span className={`pointer-events-none absolute top-1/2 grid h-16 w-16 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-sm font-bold ${skip === 'back' ? 'left-[12%]' : 'right-[12%]'}`}>{skip === 'back' ? '−10s' : '+10s'}</span>}
      {(!playing && !err && !wait) && (
        <button type="button" aria-label={ended ? 'Replay video' : 'Play video'} onClick={toggle} className="absolute left-1/2 top-1/2 grid h-[4.5rem] w-[4.5rem] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/60 ring-1 ring-white/30 backdrop-blur-sm transition-transform hover:scale-105 hover:bg-black/75">
          {ended
            ? <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5" /></svg>
            : <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>}
        </button>
      )}
      <div className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-2.5 pb-2 pt-12 transition-opacity ${ui || !started ? 'opacity-100' : 'pointer-events-none opacity-0'}`}>
        <div ref={seekBar} className="relative mx-1 mb-1.5 h-5 cursor-pointer" onMouseMove={onBarMove} onMouseLeave={() => setHover(null)}>
          <div className="absolute left-0 right-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/25 transition-all group-hover:h-1.5">
            <div className="h-full rounded-full bg-white/35" style={{ width: `${dur ? (buf / dur) * 100 : 0}%` }} />
            <div className="absolute left-0 top-0 h-full rounded-full" style={{ width: `${pct}%`, background: 'var(--ac, #2563eb)' }} />
            <span className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white opacity-0 shadow transition-opacity group-hover:opacity-100" style={{ left: `${pct}%` }} />
          </div>
          {hover && <span className="pointer-events-none absolute -top-7 -translate-x-1/2 rounded bg-black/85 px-1.5 py-0.5 text-xs tabular-nums" style={{ left: `${hover.x}%` }}>{fmt(hover.t)}</span>}
          <input type="range" min={0} max={dur || 0} step="0.1" value={cur} aria-label="Seek" onChange={(e) => seek(Number(e.target.value))} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </div>
        <div className="flex items-center gap-0.5 text-sm">
          <button type="button" className={btn} onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg> : <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>}
          </button>
          <button type="button" className={`${btn} max-sm:hidden`} onClick={() => jump(-10)} aria-label="Back 10 seconds"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5" /></svg></button>
          <button type="button" className={btn} onClick={() => { if (v.current) v.current.muted = !v.current.muted; }} aria-label={muted ? 'Unmute' : 'Mute'}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z" />{muted || vol === 0 ? <path d="m16 9 5 6m0-6-5 6" /> : <path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" />}</svg>
          </button>
          <input type="range" min={0} max={1} step="0.05" value={muted ? 0 : vol} aria-label="Volume" onChange={(e) => { if (v.current) { v.current.volume = Number(e.target.value); v.current.muted = Number(e.target.value) === 0; } }} className="mr-1 hidden h-1 w-16 cursor-pointer accent-white md:block" />
          <span className="ml-1 text-[13px] tabular-nums">{fmt(cur)} <span className="text-white/60">/ {fmt(dur)}</span></span>
          <span className="flex-1" />
          <div className="relative">
            <button type="button" className={`${btn} !w-auto px-2.5 text-xs font-bold`} onClick={() => setMenu((m) => !m)} aria-label="Playback speed" aria-expanded={menu}>{rate}×</button>
            {menu && <div role="menu" className="absolute bottom-11 right-0 rounded-lg bg-black/92 py-1 text-sm shadow-xl">{[0.5, 0.75, 1, 1.25, 1.5, 2].map((r) => <button key={r} role="menuitemradio" aria-checked={r === rate} className="block w-full px-5 py-1.5 text-left hover:bg-white/20" onClick={() => { if (v.current) v.current.playbackRate = r; setRate(r); setMenu(false); }}>{r === rate ? '✓ ' : ''}{r}×</button>)}</div>}
          </div>
          <button type="button" className={btn} onClick={full} aria-label="Full screen"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg></button>
        </div>
      </div>
    </div>
  );
}
