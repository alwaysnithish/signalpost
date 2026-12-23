import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';
import { q } from '@/lib/db';
import { publicUrlFor } from '@/lib/s3';
import { s3Base } from '@/lib/s3url';

type Asset = { storage_key: string; mime: string; public_url: string | null; storage: string | null };
const NF = () => new NextResponse('Not found', { status: 404, headers: { 'cache-control': 'public, max-age=60' } });
const SAFE = { 'x-content-type-options': 'nosniff' };

/**
 * Compatibility address for a media file: /media/<id>.
 * Every file lives in the S3 bucket (Backblaze B2) and is served by the CDN, never by this server. This route only looks up where a file
 * is and sends the browser there. The target is built from the file's key and the CURRENT S3_PUBLIC_URL, so changing the CDN domain never
 * breaks old posts. The redirect is temporary and cached for an hour only, for the same reason.
 *   ?og=1 / ?f=jpg  builds the 1200x630 JPEG that WhatsApp, Facebook, Telegram and X want for link previews.
 * Video seeking and byte ranges are handled by the CDN itself (see SETUP.md), because the browser follows this redirect and then talks to it directly.
 */
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  if (!/^[0-9a-f-]{36}$/.test(params.id)) return NF();
  const asset = (await q<Asset>('select storage_key, mime, public_url, storage from media_assets where id = $1::uuid', [params.id]))[0];
  if (!asset || !s3Base() || !/^uploads\//.test(asset.storage_key)) return NF(); // files from before the bucket (stored on a server disk) no longer exist
  const url = publicUrlFor(asset.storage_key);
  const sp = req.nextUrl.searchParams;

  if (asset.mime.startsWith('image/') && (sp.has('og') || sp.get('f') === 'jpg')) {
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) }).catch(() => null);
    if (!r?.ok) return NF();
    const img = sharp(Buffer.from(await r.arrayBuffer())).flatten({ background: '#ffffff' });
    const out = await (sp.has('og') ? img.resize(1200, 630, { fit: 'cover', position: 'attention' }) : img).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
    return new NextResponse(out, { headers: { ...SAFE, 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400' } });
  }
  return NextResponse.redirect(url, { status: 302, headers: { 'cache-control': 'public, max-age=3600' } });
}
