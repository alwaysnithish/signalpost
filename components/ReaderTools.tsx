'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

type State = 'idle' | 'playing' | 'paused';
const SPEEDS = [1, 1.25, 1.5, 0.85];
const T = {
  en: { listen: 'Listen', pause: 'Pause', resume: 'Resume', stop: 'Stop', size: 'Text size', smaller: 'Smaller text', larger: 'Larger text', speed: 'Speed', noVoice: 'No voice for this language on this device.', unsupported: 'Listening is not supported in this browser.' },
  te: { listen: 'వినండి', pause: 'ఆపండి', resume: 'కొనసాగించండి', stop: 'ముగించు', size: 'అక్షరాల పరిమాణం', smaller: 'చిన్నది', larger: 'పెద్దది', speed: 'వేగం', noVoice: 'ఈ పరికరంలో తెలుగు వాయిస్ లేదు.', unsupported: 'ఈ బ్రౌజర్‌లో వినడం సాధ్యం కాదు.' },
};

// Splits text into pieces short enough for every browser's speech engine (some stop mid-sentence on long ones).
export function chunkText(text: string, max = 220): string[] {
  const out: string[] = [];
  for (const sentence of text.replace(/\s+/g, ' ').trim().split(/(?<=[.!?।॥])\s+/)) {
    let s = sentence;
    while (s.length > max) { const cut = s.lastIndexOf(' ', max); const at = cut > 40 ? cut : max; out.push(s.slice(0, at).trim()); s = s.slice(at).trim(); }
    if (s) out.push(s);
  }
  return out;
}

// Reading progress, text size, and read-aloud for a story. Everything runs in the reader's browser; nothing is sent anywhere.
export default function ReaderTools({ lang, title }: { lang: 'en' | 'te'; title: string }) {
  const t = T[lang];
  const [state, setState] = useState<State>('idle'), [rate, setRate] = useState(1), [scale, setScale] = useState(1), [supported, setSupported] = useState(true), [note, setNote] = useState(''), [pct, setPct] = useState(0);
  const queue = useRef<string[]>([]), at = useRef(0), live = useRef(false), rateRef = useRef(1);
  rateRef.current = rate;

  const applyScale = useCallback((v: number) => {
    const n = Math.min(1.4, Math.max(0.9, Math.round(v * 20) / 20));
    setScale(n); document.documentElement.style.setProperty('--article-scale', String(n));
    try { localStorage.setItem('sp_fs', String(n)); } catch {}
  }, []);

  useEffect(() => {
    setSupported('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window);
    try { const v = Number(localStorage.getItem('sp_fs')); if (v >= 0.9 && v <= 1.4) applyScale(v); } catch {}
    const el = document.querySelector('.article'); let raf = 0;
    const onScroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
      if (!el) return; const r = el.getBoundingClientRect();
      setPct(Math.min(100, Math.max(0, ((window.innerHeight * 0.35 - r.top) / Math.max(1, r.height)) * 100)));
    }); };
    onScroll(); window.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(raf); live.current = false; if ('speechSynthesis' in window) window.speechSynthesis.cancel(); };
  }, [applyScale]);

  const stop = useCallback(() => { live.current = false; window.speechSynthesis?.cancel(); setState('idle'); }, []);
  const next = useCallback(() => {
    if (!live.current) return;
    if (at.current >= queue.current.length) { stop(); return; }
    const u = new SpeechSynthesisUtterance(queue.current[at.current]);
    const code = lang === 'te' ? 'te' : 'en', voices = window.speechSynthesis.getVoices();
    u.lang = lang === 'te' ? 'te-IN' : 'en-IN'; u.rate = rateRef.current;
    const v = voices.find((x) => x.lang.replace('_', '-').toLowerCase() === u.lang.toLowerCase()) ?? voices.find((x) => x.lang.toLowerCase().startsWith(code));
    if (v) u.voice = v;
    u.onend = () => { at.current += 1; next(); };
    u.onerror = (e) => { if (e.error !== 'canceled' && e.error !== 'interrupted') stop(); };
    window.speechSynthesis.speak(u);
  }, [lang, stop]);

  function start() {
    const el = document.querySelector('.article') as HTMLElement | null; if (!el) return;
    const voices = window.speechSynthesis.getVoices();
    if (lang === 'te' && voices.length && !voices.some((x) => x.lang.toLowerCase().startsWith('te'))) { setNote(t.noVoice); return; }
    setNote(''); window.speechSynthesis.cancel();
    queue.current = chunkText(`${title}. ${el.innerText}`); at.current = 0; live.current = true; setState('playing'); next();
  }
  function toggle() {
    if (state === 'idle') start();
    else if (state === 'playing') { window.speechSynthesis.pause(); setState('paused'); }
    else { window.speechSynthesis.resume(); setState('playing'); }
  }
  const btn = 'inline-flex items-center gap-1.5 rounded-md border border-[var(--ln)] px-3 py-1.5 text-sm font-semibold hover:bg-[var(--sf)] disabled:opacity-40';
  return (
    <>
      <div className="read-progress" style={{ transform: `scaleX(${pct / 100})` }} aria-hidden="true" data-testid="read-progress" />
      <div role="toolbar" aria-label="Reading tools" className="mt-4 flex flex-wrap items-center gap-2 border-y border-[var(--ln)] py-2.5">
        {supported ? (
          <>
            <button type="button" onClick={toggle} className={btn} aria-pressed={state === 'playing'}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{state === 'playing' ? <path d="M6 5h4v14H6zM14 5h4v14h-4z" /> : <path d="M8 5v14l11-7z" />}</svg>
              {state === 'idle' ? t.listen : state === 'playing' ? t.pause : t.resume}
            </button>
            {state !== 'idle' && <button type="button" onClick={stop} className={btn}>{t.stop}</button>}
            {state !== 'idle' && <button type="button" onClick={() => setRate(SPEEDS[(SPEEDS.indexOf(rate) + 1) % SPEEDS.length])} className={btn} aria-label={`${t.speed} ${rate}x`}>{rate}×</button>}
          </>
        ) : <span className="text-sm text-[var(--mu)]">{t.unsupported}</span>}
        <span className="ml-auto flex items-center gap-1" role="group" aria-label={t.size}>
          <button type="button" onClick={() => applyScale(scale - 0.1)} disabled={scale <= 0.9} className={btn} aria-label={t.smaller}><span className="text-xs font-bold">A</span><span aria-hidden="true">−</span></button>
          <button type="button" onClick={() => applyScale(scale + 0.1)} disabled={scale >= 1.4} className={btn} aria-label={t.larger}><span className="text-base font-bold">A</span><span aria-hidden="true">+</span></button>
        </span>
        {note && <p role="status" className="w-full text-sm text-[var(--mu)]">{note}</p>}
      </div>
    </>
  );
}
