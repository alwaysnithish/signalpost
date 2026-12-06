'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const RATIOS: [string, number | null][] = [['Original', null], ['1:1', 1], ['4:3', 4 / 3], ['3:2', 3 / 2], ['16:9', 16 / 9], ['3:4', 3 / 4], ['9:16', 9 / 16], ['Social 1.91:1', 1.91]];
type Adj = { b?: number; c?: number; s?: number; gray?: number; sepia?: number; tint?: [number, number, number] };
const PRESETS: Record<string, Adj> = { None: {}, 'Black & white': { gray: 1 }, Sepia: { sepia: 1 }, Warm: { tint: [12, 2, -12], s: 10 }, Cool: { tint: [-10, 0, 14] }, Vivid: { s: 35, c: 12 }, Fade: { c: -15, b: 8, s: -20 } };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function adjust(ctx: CanvasRenderingContext2D, w: number, h: number, a: Adj, b: number, c: number, s: number) {
  const bb = (b + (a.b ?? 0)) * 2.55, cc = clamp(c + (a.c ?? 0), -100, 100) * 2.55, ss = 1 + clamp(s + (a.s ?? 0), -100, 100) / 100;
  const cf = (259 * (cc + 255)) / (255 * (259 - cc)), gray = a.gray ?? 0, sep = a.sepia ?? 0, t = a.tint ?? [0, 0, 0];
  if (!bb && !cc && ss === 1 && !gray && !sep && !t[0] && !t[1] && !t[2]) return;
  const d = ctx.getImageData(0, 0, w, h), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    let r = p[i], g = p[i + 1], bl = p[i + 2];
    const l = 0.299 * r + 0.587 * g + 0.114 * bl;
    r = l + (r - l) * ss; g = l + (g - l) * ss; bl = l + (bl - l) * ss;
    if (gray) { r += (l - r) * gray; g += (l - g) * gray; bl += (l - bl) * gray; }
    if (sep) { const sr = 0.393 * r + 0.769 * g + 0.189 * bl, sg = 0.349 * r + 0.686 * g + 0.168 * bl, sb = 0.272 * r + 0.534 * g + 0.131 * bl; r += (sr - r) * sep; g += (sg - g) * sep; bl += (sb - bl) * sep; }
    p[i] = clamp(cf * (r + bb - 128) + 128 + t[0], 0, 255); p[i + 1] = clamp(cf * (g + bb - 128) + 128 + t[1], 0, 255); p[i + 2] = clamp(cf * (bl + bb - 128) + 128 + t[2], 0, 255);
  }
  ctx.putImageData(d, 0, 0);
}

export default function ImageEditor({ file, ratio = 'Original', onDone, onCancel }: { file: File; ratio?: string; onDone: (f: File) => void; onCancel: () => void }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null), [rot, setRot] = useState(0), [flip, setFlip] = useState(false);
  const [rk, setRk] = useState(ratio), [zoom, setZoom] = useState(1), [pos, setPos] = useState({ x: 0.5, y: 0.5 });
  const [bri, setBri] = useState(0), [con, setCon] = useState(0), [sat, setSat] = useState(0), [pre, setPre] = useState('None');
  const [maxW, setMaxW] = useState(1600), [q, setQ] = useState(0.82), [fmt, setFmt] = useState<'image/webp' | 'image/jpeg' | 'image/png'>('image/webp');
  const [size, setSize] = useState<number | null>(null), [busy, setBusy] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null), drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => { const u = URL.createObjectURL(file), i = new Image(); i.onload = () => setImg(i); i.src = u; return () => URL.revokeObjectURL(u); }, [file]);

  // The image after rotate/flip, kept so sliders stay fast.
  const base = useMemo(() => {
    if (!img) return null;
    const odd = rot % 2 === 1, w = odd ? img.naturalHeight : img.naturalWidth, h = odd ? img.naturalWidth : img.naturalHeight;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d')!; x.translate(w / 2, h / 2); x.rotate((rot * Math.PI) / 2); x.scale(flip ? -1 : 1, 1); x.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    return c;
  }, [img, rot, flip]);

  const geom = useCallback(() => {
    if (!base) return null;
    const A = RATIOS.find(([k]) => k === rk)?.[1] ?? base.width / base.height;
    const fw = Math.min(base.width, base.height * A) / zoom, fh = fw / A;
    return { A, fw, fh, sx: clamp(pos.x * base.width - fw / 2, 0, base.width - fw), sy: clamp(pos.y * base.height - fh / 2, 0, base.height - fh) };
  }, [base, rk, zoom, pos]);

  const draw = useCallback((c: HTMLCanvasElement, targetW: number) => {
    const g = geom(); if (!g || !base) return;
    const w = Math.max(1, Math.round(Math.min(targetW, g.fw))), h = Math.max(1, Math.round(w / g.A));
    c.width = w; c.height = h;
    const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high';
    if (fmt === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); }
    x.drawImage(base, g.sx, g.sy, g.fw, g.fh, 0, 0, w, h);
    adjust(x, w, h, PRESETS[pre] ?? {}, bri, con, sat);
  }, [geom, base, fmt, pre, bri, con, sat]);

  useEffect(() => { if (cv.current) draw(cv.current, 560); }, [draw]);
  // Live file-size estimate at the real export size (debounced).
  useEffect(() => {
    if (!base) return; setSize(null);
    const t = setTimeout(() => { const c = document.createElement('canvas'); draw(c, maxW || 99999); c.toBlob((b) => setSize(b?.size ?? null), fmt, q); }, 500);
    return () => clearTimeout(t);
  }, [draw, maxW, q, fmt, base]);

  function down(e: React.PointerEvent) { (e.target as Element).setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY }; }
  function move(e: React.PointerEvent) {
    const d = drag.current, g = geom(), el = cv.current; if (!d || !g || !el || !base) return;
    const k = g.fw / el.getBoundingClientRect().width;
    setPos((p) => ({ x: clamp(p.x - ((e.clientX - d.x) * k) / base.width, 0, 1), y: clamp(p.y - ((e.clientY - d.y) * k) / base.height, 0, 1) }));
    drag.current = { x: e.clientX, y: e.clientY };
  }
  const ext = fmt === 'image/png' ? 'png' : fmt === 'image/jpeg' ? 'jpg' : 'webp';
  function apply() {
    setBusy(true);
    const c = document.createElement('canvas'); draw(c, maxW || 99999);
    c.toBlob((b) => { setBusy(false); if (b) onDone(new File([b], file.name.replace(/\.[^.]+$/, '') + `-edited.${ext}`, { type: fmt })); }, fmt, q);
  }
  const row = 'flex items-center justify-between gap-3 text-sm', lab = 'font-semibold', chip = (on: boolean) => `rounded border px-2.5 py-1 text-xs font-semibold ${on ? 'border-[var(--bl)] bg-[var(--bl)] text-[var(--bg)]' : 'border-[var(--line)] hover:bg-[var(--sf)]'}`;
  const slider = (l: string, v: number, set: (n: number) => void, min = -100, max = 100, step = 1) => (
    <label className={row}><span className={lab}>{l}</span><input type="range" min={min} max={max} step={step} value={v} onChange={(e) => set(Number(e.target.value))} className="w-40" aria-label={l} /></label>);
  const jump = (x: number, y: number) => setPos({ x, y });
  return (
    <div role="dialog" aria-modal="true" aria-label="Edit image" className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-3">
      <div className="glass flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg shadow-2xl md:flex-row">
        <div className="grid min-h-[260px] flex-1 place-items-center bg-[var(--sf)] p-3">
          {img ? <canvas ref={cv} onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = null)} className="max-h-[60vh] max-w-full cursor-move touch-none rounded shadow" aria-label="Preview. Drag to reposition." /> : <p>Loading…</p>}
        </div>
        <div className="w-full space-y-3 overflow-y-auto p-4 md:w-80">
          <div><p className={`${lab} mb-1 text-sm`}>Crop shape</p><div className="flex flex-wrap gap-1">{RATIOS.map(([k]) => <button key={k} type="button" className={chip(rk === k)} onClick={() => { setRk(k); setPos({ x: 0.5, y: 0.5 }); }}>{k}</button>)}</div></div>
          {slider('Zoom', zoom, setZoom, 1, 4, 0.05)}
          <div><p className={`${lab} mb-1 text-sm`}>Position <span className="font-normal text-[var(--mu)]">(or drag the image)</span></p>
            <div className="flex flex-wrap gap-1">{([['Top', 0.5, 0], ['Center', 0.5, 0.5], ['Bottom', 0.5, 1], ['Left', 0, 0.5], ['Right', 1, 0.5]] as const).map(([n, x, y]) => <button key={n} type="button" className={chip(false)} onClick={() => jump(x, y)}>{n}</button>)}</div></div>
          <div className="flex flex-wrap gap-1"><button type="button" className={chip(false)} onClick={() => setRot((r) => (r + 3) % 4)}>⟲ Rotate left</button><button type="button" className={chip(false)} onClick={() => setRot((r) => (r + 1) % 4)}>⟳ Rotate right</button><button type="button" className={chip(flip)} onClick={() => setFlip((f) => !f)}>⇋ Flip</button></div>
          <div><p className={`${lab} mb-1 text-sm`}>Filter</p><div className="flex flex-wrap gap-1">{Object.keys(PRESETS).map((k) => <button key={k} type="button" className={chip(pre === k)} onClick={() => setPre(k)}>{k}</button>)}</div></div>
          {slider('Brightness', bri, setBri)}{slider('Contrast', con, setCon)}{slider('Saturation', sat, setSat)}
          <label className={row}><span className={lab}>Resize (max width)</span><select value={maxW} onChange={(e) => setMaxW(Number(e.target.value))} className="rounded border border-[var(--line)] px-2 py-1"><option value={0}>Original</option><option value={2400}>2400 px</option><option value={1600}>1600 px</option><option value={1200}>1200 px</option><option value={800}>800 px</option><option value={480}>480 px</option></select></label>
          <label className={row}><span className={lab}>Format</span><select value={fmt} onChange={(e) => setFmt(e.target.value as typeof fmt)} className="rounded border border-[var(--line)] px-2 py-1"><option value="image/webp">WebP (smallest)</option><option value="image/jpeg">JPEG</option><option value="image/png">PNG</option></select></label>
          {fmt !== 'image/png' && slider(`Quality ${Math.round(q * 100)}%`, q, setQ, 0.4, 0.95, 0.01)}
          <p className="text-xs text-[var(--mu)]" aria-live="polite">Result: {size === null ? 'calculating…' : size > 1048576 ? `${(size / 1048576).toFixed(1)} MB` : `${Math.round(size / 1024)} KB`}</p>
          <div className="flex gap-2 pt-1"><button type="button" onClick={apply} disabled={busy || !img} className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)] disabled:opacity-50">Use this image</button><button type="button" onClick={onCancel} className="rounded-md border border-[var(--line)] px-5 py-2">Cancel</button></div>
        </div>
      </div>
    </div>
  );
}
