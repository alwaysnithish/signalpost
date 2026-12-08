// A post's first picture or video becomes its cover automatically, so writers never need a separate cover upload.
// Regex literals on purpose: a string-built RegExp with "\\b" was mangled by the production minifier.
const TAG = /<(img|video)\b[^>]*>/gi;
const SRC = /\bsrc="([^"]+)"/i;
const POSTER = /\bposter="([^"]+)"/i;
// Our own media only: /media/<id> (older uploads) or a direct bucket address ending in /uploads/.... The server later checks the address against the database.
const OWN = /^(\/media\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|https?:\/\/[^"\s]+\/uploads\/[\w./-]+)/i;
export type MediaRef = { kind: 'image' | 'video'; src: string; poster: string | null };

/** First media reference in document order: an image, or a video (with its poster, if it has one). Values are the raw src/poster. */
export function firstMedia(html: string): MediaRef | null {
  const re = new RegExp(TAG.source, 'gi');
  for (let m = re.exec(html); m; m = re.exec(html)) {
    const src = SRC.exec(m[0])?.[1];
    if (!src || !OWN.test(src)) continue;
    const poster = POSTER.exec(m[0])?.[1] ?? null;
    return { kind: m[1].toLowerCase() === 'img' ? 'image' : 'video', src, poster: poster && OWN.test(poster) ? poster : null };
  }
  return null;
}
/** A src that is safe to show in the editor: old /media/<id> addresses get a thumbnail size, bucket addresses are used as they are. */
export const previewSrc = (src: string, w = 800) => (src.startsWith('/media/') ? `${src.split('?')[0]}?w=${w}` : src);
