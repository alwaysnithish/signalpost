import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';
import { q } from '@/lib/db';
import { getObject, safeKey } from '@/lib/storage';
import { isS3Url } from '@/lib/s3url';

type Asset = { storage_key: string; mime: string; filename: string | null; public_url: string | null };
const NF = () => new NextResponse('Not found', { status: 404 });
const SAFE = { 'x-content-type-options': 'nosniff' };

/**
 * Public media.
 *  - Images: optimized WebP/AVIF copies (?w=800|1600). ?og=1 gives a 1200x630 JPEG for link previews (WhatsApp, Facebook, X, Telegram).
 *    GIF and SVG are served as the original when no size is asked for.
 *  - Video: streamed with byte ranges so players can seek. Direct navigation or scripted download requests are refused, and the
 *    response is marked inline-only. (A browser must fetch the video to play it, so this deters casual saving; it is not DRM.)
 *  - Documents: always sent as a download with their original file name.
 */
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  if (!/^[0-9a-f-]{36}$/.test(params.id)) return NF();
  const asset = (await q<Asset>('select storage_key, mime, filename, public_url from media_assets where id = $1::uuid', [params.id]))[0];
  if (!asset) return NF();
  const sp = req.nextUrl.searchParams;

  // Files stored in the S3 bucket (Backblaze B2 behind Cloudflare) are served from there, not by this server. This route only redirects (cached for a year) so older /media/<id> addresses keep working,
  // and builds the 1200x630 JPEG that WhatsApp, Facebook, Telegram and X want for link previews. The original is never proxied.
  if (asset.public_url) {
    if (!isS3Url(asset.public_url)) return NF();
    if (asset.mime.startsWith('image/') && (sp.has('og') || sp.get('f') === 'jpg')) {
      const r = await fetch(asset.public_url, { signal: AbortSignal.timeout(8000) }).catch(() => null);
      if (!r?.ok) return NF();
      const img = sharp(Buffer.from(await r.arrayBuffer())).flatten({ background: '#ffffff' });
      const out = await (sp.has('og') ? img.resize(1200, 630, { fit: 'cover', position: 'attention' }) : img).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
      return new NextResponse(out, { headers: { ...SAFE, 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400' } });
    }
    return NextResponse.redirect(asset.public_url, { status: 301, headers: { 'cache-control': 'public, max-age=31536000, immutable' } });
  }
  if (!safeKey(asset.storage_key)) return NF();

  if (asset.mime.startsWith('video/')) {
    const dest = req.headers.get('sec-fetch-dest'), site = req.headers.get('sec-fetch-site');
    if ((dest && !['video', 'audio', 'track'].includes(dest)) || (site && site === 'cross-site')) return new NextResponse('Not available for direct download.', { status: 403, headers: SAFE });
    const buf = await getObject(asset.storage_key).catch(() => null);
    if (!buf) return NF();
    const size = buf.length;
    const base = { ...SAFE, 'content-type': asset.mime, 'accept-ranges': 'bytes', 'content-disposition': 'inline', 'x-robots-tag': 'noindex', 'cache-control': 'private, max-age=3600', 'cross-origin-resource-policy': 'same-origin' };
    const range = req.headers.get('range')?.match(/bytes=(\d*)-(\d*)/);
    if (range) {
      let start: number, end: number;
      if (range[1] === '' && range[2] !== '') { start = Math.max(0, size - Number(range[2])); end = size - 1; }
      else { start = Number(range[1]); end = range[2] === '' ? size - 1 : Math.min(Number(range[2]), size - 1); }
      if (!(start >= 0 && start <= end && start < size)) return new NextResponse(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
      const chunk = buf.subarray(start, end + 1);
      return new NextResponse(chunk, { status: 206, headers: { ...base, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': String(chunk.length) } });
    }
    return new NextResponse(buf, { headers: { ...base, 'content-length': String(size) } });
  }

  if (asset.mime.startsWith('image/')) {
    const wantsSize = sp.has('w') || sp.has('og') || sp.has('f');
    if (!wantsSize && (asset.mime === 'image/gif' || asset.mime === 'image/svg+xml')) {
      const body = await getObject(asset.storage_key).catch(() => null);
      if (!body) return NF();
      const h: Record<string, string> = { ...SAFE, 'content-type': asset.mime, 'cache-control': 'public, max-age=86400' };
      if (asset.mime === 'image/svg+xml') h['content-security-policy'] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
      return new NextResponse(body, { headers: h });
    }
    const width = Math.min(1600, Math.max(100, Number(sp.get('w')) || 1600));
    const fmt = sp.get('f') === 'avif' ? 'avif' : 'webp';
    const v = (await q<{ storage_key: string; format: string }>(
      'select storage_key, format from media_variants where media_id = $1::uuid order by (format = $2) desc, abs(width - $3) limit 1',
      [params.id, fmt, sp.has('og') ? 1600 : width]))[0];
    if (!v || !safeKey(v.storage_key)) return NF();
    const body = await getObject(v.storage_key).catch(() => null);
    if (!body) return NF();
    const cache = { ...SAFE, 'cache-control': 'public, max-age=86400' };
    if (sp.has('og') || sp.get('f') === 'jpg') {
      // JPEG is the format every chat and social crawler accepts. og=1 crops to the 1.91:1 preview shape.
      const img = sharp(body).flatten({ background: '#ffffff' });
      const out = await (sp.has('og') ? img.resize(1200, 630, { fit: 'cover', position: 'attention' }) : img).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
      return new NextResponse(out, { headers: { ...cache, 'content-type': 'image/jpeg' } });
    }
    return new NextResponse(body, { headers: { ...cache, 'content-type': v.format === 'avif' ? 'image/avif' : 'image/webp' } });
  }

  // Documents: force a download, never render in the browser.
  const body = await getObject(asset.storage_key).catch(() => null);
  if (!body) return NF();
  const name = (asset.filename || 'file').replace(/[^\w.\- ()\u0900-\u0DFF]/g, '_');
  return new NextResponse(body, { headers: { ...SAFE, 'content-type': asset.mime, 'content-disposition': `attachment; filename="${name}"; filename*=UTF-8''${encodeURIComponent(asset.filename || 'file')}`, 'cache-control': 'public, max-age=86400' } });
}
