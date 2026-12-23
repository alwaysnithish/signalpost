// Browser-side media upload.
//   Images (not GIF): resized to max 1200 px wide and converted to WebP (quality 0.8) with the Canvas API, then
//   Step 1  POST /api/upload/presign   -> a 5-minute presigned PUT URL for the storage bucket
//   Step 2  PUT the file straight to the bucket (with progress; it never touches this app's server)
//   Step 3  POST /api/upload/complete  -> the server checks the stored file and saves its public URL in the database
// Anything direct upload does not cover (SVG, documents) goes through the server, which writes it to the same bucket. Nothing is stored on this server's disk or in the database.
export type UploadResult = { ok: true; id: string; url: string; poster_id?: string | null; bytes?: number } | { ok: false; error: string };
export type UploadOpts = { alt?: string; filename?: string; posterId?: string; duration?: number; onProgress?: (percent: number) => void };

const MAX_WIDTH = 1200, QUALITY = 0.8;
const DIRECT = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm']);
type Cfg = { s3: boolean; watermark: { enabled: boolean; text: string } };
let cfg: Promise<Cfg> | null = null;
const getCfg = () => (cfg ??= fetch('/api/upload/config').then((r) => (r.ok ? r.json() : Promise.reject())).catch(() => ({ s3: false, watermark: { enabled: false, text: '' } }) as Cfg));

function typeOf(f: File) {
  if (f.type) return f.type;
  const ext = f.name.split('.').pop()?.toLowerCase();
  return ({ mp4: 'video/mp4', webm: 'video/webm', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' } as Record<string, string>)[ext ?? ''] ?? '';
}

/** Length of a video in whole seconds, or null when the file does not say (recorded WebM often does not). */
function videoSeconds(f: File): Promise<number | null> {
  return new Promise((res) => {
    const v = document.createElement('video'), u = URL.createObjectURL(f); v.preload = 'metadata';
    const done = (d: number | null) => { URL.revokeObjectURL(u); res(d); };
    v.onloadedmetadata = () => done(isFinite(v.duration) && v.duration > 0 ? Math.round(v.duration) : null); v.onerror = () => done(null); v.src = u;
  });
}
const blob = (c: HTMLCanvasElement, type: string, q: number) => new Promise<Blob | null>((res) => c.toBlob(res, type, q));
/** Resize to at most 1200 px wide and re-encode as WebP (JPEG on the few browsers that cannot encode WebP). Keeps the original if that would be bigger. */
export async function compressImage(file: File, wm?: Cfg['watermark']): Promise<File> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, MAX_WIDTH / bmp.width), w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const draw = (flatten: boolean) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high';
    if (flatten) { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); }
    x.drawImage(bmp, 0, 0, w, h);
    if (wm?.enabled && wm.text) { // the site's photo credit, bottom right
      const size = Math.max(12, Math.round(w * 0.032)); x.font = `600 ${size}px sans-serif`; x.textAlign = 'right'; x.textBaseline = 'bottom';
      x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = size / 4; x.fillStyle = 'rgba(255,255,255,.88)'; x.fillText(wm.text, w - size * 0.6, h - size * 0.5);
    }
    return c;
  };
  let out = await blob(draw(false), 'image/webp', QUALITY), ext = 'webp';
  if (!out || out.type !== 'image/webp') { out = await blob(draw(true), 'image/jpeg', 0.82); ext = 'jpg'; }
  bmp.close?.();
  if (!out || (out.size >= file.size && file.type === 'image/webp' && k === 1 && !wm?.enabled)) return file;
  return new File([out], file.name.replace(/\.[^.]+$/, '') + '.' + ext, { type: out.type });
}

function send(method: 'PUT' | 'POST', url: string, body: XMLHttpRequestBodyInit, headers: Record<string, string>, onProgress?: (p: number) => void) {
  return new Promise<{ status: number; text: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest(); xhr.open(method, url);
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100)); };
    xhr.onload = () => resolve({ status: xhr.status, text: xhr.responseText });
    xhr.onerror = () => reject(new Error('network'));
    xhr.send(body);
  });
}

async function legacy(file: File, o: UploadOpts): Promise<UploadResult> {
  const fd = new FormData(); fd.append('file', file);
  if (o.alt) fd.append('alt', o.alt); if (o.filename) fd.append('filename', o.filename); if (o.posterId) fd.append('poster_id', o.posterId); if (o.duration) fd.append('duration', String(o.duration));
  try {
    const r = await send('POST', '/api/media', fd, {}, o.onProgress); const j = JSON.parse(r.text || '{}');
    return r.status < 300 ? { ok: true, id: j.id, url: j.url, poster_id: j.poster_id, bytes: j.bytes } : { ok: false, error: j.error ?? 'Upload failed.' };
  } catch { return { ok: false, error: 'Upload failed. Check your connection.' }; }
}

export async function uploadMedia(file: File, o: UploadOpts = {}): Promise<UploadResult> {
  const c = await getCfg(), type = typeOf(file);
  if (!c.s3 || !DIRECT.has(type)) return legacy(file, o);
  let body = file;
  if (type.startsWith('image/') && type !== 'image/gif') { try { body = await compressImage(file, c.watermark); } catch { body = file; } }
  const bodyType = typeOf(body);
  const secs = bodyType.startsWith('video/') ? o.duration ?? (await videoSeconds(body)) : null;
  o.onProgress?.(0);
  const pre = await fetch('/api/upload/presign', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ filename: body.name, contentType: bodyType, size: body.size }) });
  const p = await pre.json().catch(() => ({}));
  if (pre.status === 501) return legacy(file, o); // direct upload not set up on this server
  if (!pre.ok) return { ok: false, error: p.error ?? 'Could not start the upload.' };
  try {
    const put = await send('PUT', p.uploadUrl, body, p.headers, o.onProgress);
    if (put.status < 200 || put.status >= 300) return { ok: false, error: put.status === 403 ? 'The storage service refused the upload (the link may have expired). Try again.' : `Upload failed (${put.status}).` };
  } catch { return { ok: false, error: 'The upload was blocked. Check your connection, or that the storage bucket allows uploads from this site.' }; }
  o.onProgress?.(100);
  const finish = () => fetch('/api/upload/complete', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: p.key, alt: o.alt, filename: o.filename ?? file.name, poster_id: o.posterId, duration: secs }) });
  let done = await finish();
  // A just-written file can take a moment to be visible: ask again before giving up.
  for (let i = 0; i < 3 && done.status === 409; i++) { await new Promise((r) => setTimeout(r, 900 * (i + 1))); done = await finish(); }
  const j = await done.json().catch(() => ({}));
  return done.ok ? { ok: true, id: j.id, url: j.publicUrl ?? j.url, poster_id: j.poster_id, bytes: j.bytes } : { ok: false, error: j.error ?? 'The file could not be saved.' };
}
