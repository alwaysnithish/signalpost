// A post's first picture or video becomes its cover automatically, so writers never need a separate cover upload.
// Regex literals on purpose: a string-built RegExp with "\b" was mangled by the production minifier.
const TAG = /<(img|video)\b[^>]*>/gi;
const SRC = /\bsrc="\/media\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;
const POSTER = /\bposter="\/media\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;

/** First media reference in document order: an image, or a video (with its poster, if it has one). */
export function firstMedia(html: string): { kind: 'image' | 'video'; id: string; poster: string | null } | null {
  const re = new RegExp(TAG.source, 'gi');
  for (let m = re.exec(html); m; m = re.exec(html)) {
    const id = SRC.exec(m[0])?.[1];
    if (!id) continue;
    if (m[1].toLowerCase() === 'img') return { kind: 'image', id, poster: null };
    return { kind: 'video', id, poster: POSTER.exec(m[0])?.[1] ?? null };
  }
  return null;
}
