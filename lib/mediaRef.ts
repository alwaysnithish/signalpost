import { q } from './db';
import type { MediaRef } from './cover';

const ID = /^\/media\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;
/** The media record behind an address: /media/<id>, or a direct bucket address saved in media_assets.public_url. */
export async function mediaIdFromSrc(src: string | null): Promise<string | null> {
  if (!src) return null;
  const m = ID.exec(src);
  if (m) return m[1];
  if (/^https?:\/\//.test(src)) return (await q<{ id: string }>('select id from media_assets where public_url = $1', [src.split('?')[0]]).catch(() => []))[0]?.id ?? null;
  return null;
}
/** The image that represents a media reference: the image itself, or a video's poster (its thumbnail). */
export async function coverIdFor(m: MediaRef): Promise<string | null> {
  if (m.kind === 'image') return mediaIdFromSrc(m.src);
  if (m.poster) return mediaIdFromSrc(m.poster);
  const vid = await mediaIdFromSrc(m.src);
  return vid ? (await q<{ poster_id: string | null }>('select poster_id from media_assets where id = $1::uuid', [vid]))[0]?.poster_id ?? null : null;
}
