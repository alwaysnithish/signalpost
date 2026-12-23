import { brandText } from '@/lib/brand';
import sharp from 'sharp';
import { getUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { watermarkSvg } from '@/lib/images';

export async function GET() {
  const u = await getUser();
  if (!u || !u.roles.includes('admin')) return new Response('Forbidden', { status: 403 });
  const t = (await q<{ value: unknown }>("select value from settings where key = 'watermark_text'"))[0]?.value;
  const text = brandText(t);
  const w = 800, h = 500;
  const img = await sharp({ create: { width: w, height: h, channels: 3, background: '#1d4ed8' } })
    .composite([{ input: watermarkSvg(w, h, text), gravity: 'southeast' }]).webp({ quality: 80 }).toBuffer();
  return new Response(new Uint8Array(img), { headers: { 'content-type': 'image/webp', 'cache-control': 'no-store' } });
}
