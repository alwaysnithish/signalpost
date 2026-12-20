'use client';
import { useEffect, useRef, useState } from 'react';

const PRESETS: [string, number, number][] = [['Original quality', 0, 0], ['720p (balanced)', 720, 2_500_000], ['480p (small)', 480, 1_200_000], ['360p (smallest)', 360, 700_000]];
const mimeOk = () => (typeof MediaRecorder === 'undefined' ? null : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find((m) => MediaRecorder.isTypeSupported(m)) ?? null);
const t2 = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const mb = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);

// Video tools that run in the browser: preview, trim, compress (re-encode at a lower size) and choose the thumbnail.
// Re-encoding plays the clip through once, so it takes about as long as the clip itself.
export default function VideoTools({ file, onDone, onCancel }: { file: File; onDone: (video: File, poster: File | null, seconds: number) => void; onCancel: () => void }) {
  const [url, setUrl] = useState(''), [dur, setDur] = useState(0), [a, setA] = useState(0), [b, setB] = useState(0);
  const [pre, setPre] = useState(0), [thumbT, setThumbT] = useState(0), [thumb, setThumb] = useState<{ blob: Blob; src: string } | null>(null);
  const [prog, setProg] = useState<number | null>(null), [err, setErr] = useState('');
  const pv = useRef<HTMLVideoElement>(null), cancel = useRef(false), mime = useRef<string | null>(null);
  useEffect(() => { mime.current = mimeOk(); const u = URL.createObjectURL(file); setUrl(u); return () => URL.revokeObjectURL(u); }, [file]);

  const frame = (t: number) => new Promise<{ blob: Blob; src: string } | null>((res) => {
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
    v.onloadedmetadata = () => { v.currentTime = Math.min(Math.max(0, t), Math.max(0, v.duration - 0.05)); };
    v.onseeked = () => {
      const k = Math.min(1, 960 / v.videoWidth), c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
      c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height);
      c.toBlob((bl) => res(bl ? { blob: bl, src: URL.createObjectURL(bl) } : null), 'image/jpeg', 0.85);
    };
    v.onerror = () => res(null);
  });
  useEffect(() => { if (!url || !dur) return; const t = setTimeout(() => frame(thumbT).then((f) => f && setThumb(f)), 250); return () => clearTimeout(t); /* eslint-disable-next-line */ }, [thumbT, url, dur]);

  const trimmed = a > 0.05 || b < dur - 0.05, needs = trimmed || pre > 0, canEncode = !!mime.current;
  function previewTrim() { const v = pv.current; if (!v) return; v.currentTime = a; v.play(); const stop = () => { if (v.currentTime >= b) { v.pause(); v.removeEventListener('timeupdate', stop); } }; v.addEventListener('timeupdate', stop); }

  async function encode(): Promise<File> {
    const v = document.createElement('video'); v.src = url; v.playsInline = true; v.preload = 'auto';
    await new Promise<void>((r, j) => { v.onloadedmetadata = () => r(); v.onerror = () => j(new Error('load')); });
    const [, h0, bits] = PRESETS[pre], k = h0 && v.videoHeight > h0 ? h0 / v.videoHeight : 1;
    const w = Math.round((v.videoWidth * k) / 2) * 2, h = Math.round((v.videoHeight * k) / 2) * 2;
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!;
    const stream = c.captureStream(30), ac = new AudioContext(), dest = ac.createMediaStreamDestination();
    ac.createMediaElementSource(v).connect(dest); await ac.resume();
    dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    const rec = new MediaRecorder(stream, { mimeType: mime.current!, videoBitsPerSecond: bits || 4_000_000 }), chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise<void>((r) => (rec.onstop = () => r()));
    v.currentTime = a; await new Promise<void>((r) => (v.onseeked = () => r()));
    rec.start(250); await v.play();
    await new Promise<void>((r) => {
      const tick = () => {
        x.drawImage(v, 0, 0, w, h); setProg(Math.min(1, (v.currentTime - a) / Math.max(0.1, b - a)));
        if (cancel.current || v.currentTime >= b || v.ended) { v.pause(); r(); } else requestAnimationFrame(tick);
      }; tick();
    });
    rec.stop(); await done; ac.close();
    if (cancel.current) throw new Error('cancelled');
    const ext = mime.current!.startsWith('video/mp4') ? 'mp4' : 'webm';
    return new File(chunks.length ? [new Blob(chunks, { type: mime.current! })] : [], file.name.replace(/\.[^.]+$/, '') + `-edited.${ext}`, { type: mime.current! });
  }
  async function go() {
    setErr(''); cancel.current = false;
    try {
      const out = needs && canEncode ? await encode() : file;
      const poster = thumb ? new File([thumb.blob], 'thumbnail.jpg', { type: 'image/jpeg' }) : null;
      onDone(out, poster, Math.max(1, Math.round(needs && canEncode ? b - a : dur)));
    } catch (e) { setProg(null); if ((e as Error).message !== 'cancelled') setErr('The video could not be processed in this browser. You can upload the original.'); }
  }
  const lab = 'text-sm font-semibold', box = 'rounded border border-[var(--line)] px-2 py-1';
  return (
    <div role="dialog" aria-modal="true" aria-label="Edit video" className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-3">
      <div className="glass max-h-[94vh] w-full max-w-2xl space-y-3 overflow-y-auto rounded-lg p-5 shadow-2xl">
        <h2 className="gh !p-0">Video tools</h2>
        {url && <video ref={pv} src={url} controls playsInline className="max-h-[40vh] w-full rounded bg-black" onLoadedMetadata={(e) => { const d = e.currentTarget.duration; setDur(d); setB(d); setThumbT(Math.min(1, d * 0.1)); }} />}
        {dur > 0 && (
          <>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className={lab}>Start {t2(a)}<input type="range" min={0} max={dur} step={0.1} value={a} onChange={(e) => { const n = Number(e.target.value); setA(Math.min(n, b - 0.5)); if (pv.current) pv.current.currentTime = n; }} className="w-full" /></label>
              <label className={lab}>End {t2(b)}<input type="range" min={0} max={dur} step={0.1} value={b} onChange={(e) => { const n = Number(e.target.value); setB(Math.max(n, a + 0.5)); if (pv.current) pv.current.currentTime = n; }} className="w-full" /></label>
            </div>
            <div className="flex flex-wrap items-center gap-2"><button type="button" className={box + ' text-sm font-semibold'} onClick={previewTrim}>Preview trim</button><span className="text-xs text-[var(--mu)]">Length after trim: {t2(b - a)} of {t2(dur)}</span></div>
            <label className={`${lab} block`}>Compression
              <select value={pre} onChange={(e) => setPre(Number(e.target.value))} className={`${box} mt-1 w-full`} disabled={!canEncode}>{PRESETS.map(([n], i) => <option key={n} value={i}>{n}</option>)}</select>
              <span className="mt-1 block text-xs font-normal text-[var(--mu)]">{canEncode ? `Original file: ${mb(file.size)}. Trimming or compressing re-encodes the clip in your browser and takes about as long as the clip.` : 'This browser cannot re-encode video. The original file will be uploaded.'}</span>
            </label>
            <div className="flex items-center gap-3">
              {thumb ? <img src={thumb.src} alt="Chosen thumbnail" className="h-20 rounded border border-[var(--line)]" /> : <span className="h-20 w-36 rounded bg-[var(--sf)]" />}
              <label className={`${lab} flex-1`}>Thumbnail frame {t2(thumbT)}<input type="range" min={0} max={dur} step={0.1} value={thumbT} onChange={(e) => setThumbT(Number(e.target.value))} className="w-full" /></label>
            </div>
          </>
        )}
        {prog !== null && <div role="progressbar" aria-valuenow={Math.round(prog * 100)} className="h-2 overflow-hidden rounded bg-[var(--sf)]"><div className="h-full bg-brand" style={{ width: `${prog * 100}%` }} /></div>}
        {err && <p role="alert" className="text-sm">{err}</p>}
        <div className="flex gap-2">
          <button type="button" onClick={go} disabled={prog !== null || !dur} className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)] disabled:opacity-50">{prog !== null ? 'Processing…' : 'Use this video'}</button>
          <button type="button" onClick={() => { cancel.current = true; if (prog === null) onCancel(); }} className="rounded-md border border-[var(--line)] px-5 py-2">{prog !== null ? 'Stop' : 'Cancel'}</button>
        </div>
      </div>
    </div>
  );
}
