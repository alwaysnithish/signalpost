import { q } from './db';

// Every post that has a picture or video shows it in the feed, whatever its format. If the writer did not pick a cover,
// the first picture or video inside the text is used (for a video, its thumbnail is the cover and the video plays from it).
export async function coverFromBody(html: string): Promise<string | null> {
  const m = html.match(/<(?:img|video)\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/i) ?? html.match(/<video\b[^>]*?\bposter\s*=\s*["']([^"']+)["']/i);
  if (!m) return null;
  const src = m[1];
  const id = src.match(/\/media\/([0-9a-f-]{36})/i)?.[1];
  const row = (await q<{ id: string; poster_id: string | null }>(
    id ? 'select id, poster_id from media_assets where id = $1::uuid' : 'select id, poster_id from media_assets where public_url = $1 limit 1', [id ?? src]).catch(() => []))[0];
  return row ? (row.poster_id ?? row.id) : null;
}
