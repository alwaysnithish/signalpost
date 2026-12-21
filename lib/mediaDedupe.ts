import { q } from './db';

// A post's cover is usually the first picture or video inside its text. Showing both made the same media appear twice.
// "Family" = every file that stands for the cover: the cover itself, the video it is the thumbnail of, and (for a video cover) its thumbnail.
export type Family = { ids: string[]; urls: string[] };

export async function mediaFamily(coverId: string | null | undefined, coverUrl?: string | null): Promise<Family> {
  const fam: Family = { ids: [], urls: coverUrl ? [coverUrl] : [] };
  if (!coverId) return fam;
  const rows = await q<{ id: string; public_url: string | null }>(
    `select id, public_url from media_assets
      where id = $1::uuid or poster_id = $1::uuid or id = (select poster_id from media_assets where id = $1::uuid)`, [coverId]).catch(() => []);
  fam.ids = rows.length ? rows.map((r) => r.id) : [coverId];
  rows.forEach((r) => { if (r.public_url) fam.urls.push(r.public_url); });
  return fam;
}

const refs = (chunk: string, f: Family) => f.ids.some((id) => chunk.includes(id)) || f.urls.some((u) => chunk.includes(u));
export const bodyHasMedia = (html: string, f: Family) => refs(html, f);

/** Remove the figure / video / picture that is the cover, so a post never shows its media twice. */
export function stripCoverMedia(html: string, f: Family): string {
  if (!f.ids.length && !f.urls.length) return html;
  return html
    .replace(/<figure\b[^>]*>[\s\S]*?<\/figure>/gi, (m) => (/<(img|video|iframe)\b/i.test(m) && refs(m, f) ? '' : m))
    .replace(/<video\b[\s\S]*?<\/video>/gi, (m) => (refs(m, f) ? '' : m))
    .replace(/<img\b[^>]*>/gi, (m) => (refs(m, f) ? '' : m));
}
