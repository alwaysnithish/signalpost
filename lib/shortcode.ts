// Permanent short codes. The code is derived from the item's permanent numeric ID, so a short link keeps
// working when a title or slug changes, and needs no lookup table: A = article/short post/photo story, P = poll, L = live event.
export type Kind = 'A' | 'P' | 'L';
export const shortCode = (kind: Kind, id: number | string) => kind + Number(id).toString(36);
export function decodeShort(code: string): { kind: Kind; id: number } | null {
  const m = /^([APL])([0-9a-z]{1,9})$/.exec(code);
  if (!m) return null;
  const id = parseInt(m[2], 36);
  return Number.isSafeInteger(id) && id > 0 ? { kind: m[1] as Kind, id } : null;
}
export const shortUrl = (origin: string, kind: Kind, id: number | string) => `${origin.replace(/\/+$/, '')}/s/${shortCode(kind, id)}`;
