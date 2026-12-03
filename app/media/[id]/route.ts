import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { getObject, safeKey } from '@/lib/storage';

// Public media. Images: derived copies (watermarked when enabled). Videos: the uploaded file, with byte-range support so players can seek.
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  if (!/^[0-9a-f-]{36}$/.test(params.id)) return new NextResponse('Not found', { status: 404 });
  const asset = (await q<{ storage_key: string; mime: string }>('select storage_key, mime from media_assets where id = $1::uuid', [params.id]))[0];
  if (asset?.mime.startsWith('video/')) {
    if (!safeKey(asset.storage_key)) return new NextResponse('Not found', { status: 404 });
    const buf = await getObject(asset.storage_key).catch(() => null);
    if (!buf) return new NextResponse('Not found', { status: 404 });
    const size = buf.length;
    const range = req.headers.get('range')?.match(/bytes=(\d*)-(\d*)/);
    if (range) {
      let start: number, end: number;
      if (range[1] === '' && range[2] !== '') { start = Math.max(0, size - Number(range[2])); end = size - 1; }
      else { start = Number(range[1]); end = range[2] === '' ? size - 1 : Math.min(Number(range[2]), size - 1); }
      if (!(start >= 0 && start <= end && start < size)) return new NextResponse(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
      const chunk = buf.subarray(start, end + 1);
      return new NextResponse(chunk, { status: 206, headers: { 'content-type': asset.mime, 'content-range': `bytes ${start}-${end}/${size}`, 'accept-ranges': 'bytes', 'content-length': String(chunk.length), 'cache-control': 'public, max-age=86400' } });
    }
    return new NextResponse(buf, { headers: { 'content-type': asset.mime, 'accept-ranges': 'bytes', 'content-length': String(size), 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff' } });
  }
  const width = Math.min(1600, Math.max(100, Number(req.nextUrl.searchParams.get('w')) || 1600));
  const fmt = req.nextUrl.searchParams.get('f') === 'avif' ? 'avif' : 'webp';
  const v = (await q<{ storage_key: string; format: string }>(
    'select storage_key, format from media_variants where media_id = $1::uuid order by (format = $2) desc, abs(width - $3) limit 1',
    [params.id, fmt, width]))[0];
  if (!v || !safeKey(v.storage_key)) return new NextResponse('Not found', { status: 404 });
  try {
    const body = await getObject(v.storage_key);
    return new NextResponse(body, { headers: { 'content-type': v.format === 'avif' ? 'image/avif' : 'image/webp', 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff' } });
  } catch {
    return new NextResponse('Not found', { status: 404 });
  }
}
