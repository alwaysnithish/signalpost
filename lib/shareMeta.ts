import { q } from './db';
import { getSocial } from './social';
import { publicUrlFor } from './s3';
import { s3Base } from './s3url';

/** "@handle" of the site's X account, taken from the social link an admin saved, for Twitter cards. */
export async function twitterSite(): Promise<string | undefined> {
  const url = (await getSocial().catch(() => ({} as Record<string, string>))).x;
  const h = url?.match(/(?:x|twitter)\.com\/@?([A-Za-z0-9_]{1,15})/i)?.[1];
  return h ? `@${h}` : undefined;
}

/** Public address of the first video in a post (for og:video, which Facebook, WhatsApp, Telegram and LinkedIn can play or show as a video link). */
export async function firstVideoUrl(html: string): Promise<string | null> {
  const src = html.match(/<video\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/i)?.[1];
  if (!src) return null;
  const id = src.match(/\/media\/([0-9a-f-]{36})/i)?.[1];
  if (!id) return /^https:\/\//.test(src) ? src : null;
  if (!s3Base()) return null;
  const key = (await q<{ storage_key: string }>('select storage_key from media_assets where id = $1::uuid', [id]).catch(() => []))[0]?.storage_key;
  return key && /^uploads\//.test(key) ? publicUrlFor(key) : null;
}
