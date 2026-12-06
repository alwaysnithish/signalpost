// Upload validation by content, not by the browser-reported type. Returns the real type or null.
export type Detected = { mime: string; ext: string; kind: 'image' | 'video' | 'doc' };
type Bytes = ArrayLike<number>;
const at = (b: Bytes, i: number) => (i < b.length ? b[i] : -1);
const has = (b: Bytes, sig: number[], from = 0) => sig.every((v, i) => at(b, from + i) === v);
const str = (b: Bytes, from: number, to: number) => { let s = ''; for (let i = from; i < to && i < b.length; i++) s += String.fromCharCode(b[i]); return s; };
const contains = (b: Bytes, needle: string) => { const n = needle.length; for (let i = 0; i + n <= b.length; i++) { let ok = true; for (let j = 0; j < n; j++) if (b[i + j] !== needle.charCodeAt(j)) { ok = false; break; } if (ok) return true; } return false; };

export const MB = 1024 * 1024;
export const LIMITS = { image: 8 * MB, svg: 1 * MB, gif: 8 * MB, doc: 15 * MB, video: Number(process.env.MAX_VIDEO_MB || 80) * MB };
export const DOC_MIMES: Record<string, string> = {
  pdf: 'application/pdf', doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};
export const ALL_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml', 'video/mp4', 'video/webm', ...Object.values(DOC_MIMES)];

export function detect(b: Bytes, filename: string): Detected | null {
  const ext = (filename.split('.').pop() ?? '').toLowerCase();
  if (has(b, [0xff, 0xd8, 0xff])) return { mime: 'image/jpeg', ext: 'jpg', kind: 'image' };
  if (has(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: 'image/png', ext: 'png', kind: 'image' };
  if (str(b, 0, 4) === 'RIFF' && str(b, 8, 12) === 'WEBP') return { mime: 'image/webp', ext: 'webp', kind: 'image' };
  if (str(b, 0, 6) === 'GIF87a' || str(b, 0, 6) === 'GIF89a') return { mime: 'image/gif', ext: 'gif', kind: 'image' };
  if (str(b, 4, 8) === 'ftyp') return { mime: 'video/mp4', ext: 'mp4', kind: 'video' };
  if (has(b, [0x1a, 0x45, 0xdf, 0xa3])) return { mime: 'video/webm', ext: 'webm', kind: 'video' };
  if (str(b, 0, 5) === '%PDF-') return { mime: DOC_MIMES.pdf, ext: 'pdf', kind: 'doc' };
  if (has(b, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]) && ext === 'doc') return { mime: DOC_MIMES.doc, ext: 'doc', kind: 'doc' };
  if (has(b, [0x50, 0x4b, 0x03, 0x04])) {
    // Office files are zip archives; the entry names inside tell the real type. Macro-enabled formats (docm, xlsm, pptm) are refused.
    if (contains(b, 'vbaProject.bin')) return null;
    if (ext === 'docx' && contains(b, 'word/document.xml')) return { mime: DOC_MIMES.docx, ext: 'docx', kind: 'doc' };
    if (ext === 'xlsx' && contains(b, 'xl/workbook.xml')) return { mime: DOC_MIMES.xlsx, ext: 'xlsx', kind: 'doc' };
    if (ext === 'pptx' && contains(b, 'ppt/presentation.xml')) return { mime: DOC_MIMES.pptx, ext: 'pptx', kind: 'doc' };
    return null;
  }
  if (ext === 'svg' && contains(b, '<svg')) return { mime: 'image/svg+xml', ext: 'svg', kind: 'image' };
  return null;
}
export const maxFor = (d: Detected) => (d.kind === 'video' ? LIMITS.video : d.kind === 'doc' ? LIMITS.doc : d.mime === 'image/svg+xml' ? LIMITS.svg : d.mime === 'image/gif' ? LIMITS.gif : LIMITS.image);
export const cleanName = (n: string) => n.replace(/[\\/\u0000-\u001f"]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120) || 'file';
