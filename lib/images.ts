import sharp from 'sharp';

export const WIDTHS = [800, 1600];
const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]);

/** Watermark drawn in the bottom-right corner. Only ever applied to derived copies, never to originals. */
export function watermarkSvg(w: number, h: number, text: string): Buffer {
  const size = Math.max(14, Math.round(w / 28));
  return Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg"><text x="${w - 14}" y="${h - 14}" text-anchor="end" font-family="sans-serif" font-size="${size}" font-weight="700" fill="#ffffff" fill-opacity="0.8" stroke="#000000" stroke-opacity="0.35" stroke-width="1">${esc(text.slice(0, 40))}</text></svg>`);
}

export type Variant = { width: number; format: 'webp' | 'avif'; data: Buffer; watermarked: boolean };

/** Throws if the input is not a decodable image. AVIF is skipped quietly if this build cannot encode it. */
export async function makeVariants(input: Buffer, watermark: string | null): Promise<Variant[]> {
  const out: Variant[] = [];
  for (const width of WIDTHS) {
    const { data: resized, info } = await sharp(input, { failOn: 'error' }).rotate()
      .resize({ width, withoutEnlargement: true }).toBuffer({ resolveWithObject: true });
    const base = watermark
      ? await sharp(resized).composite([{ input: watermarkSvg(info.width, info.height, watermark), gravity: 'southeast' }]).toBuffer()
      : resized;
    out.push({ width, format: 'webp', data: await sharp(base).webp({ quality: 80 }).toBuffer(), watermarked: !!watermark });
    try {
      out.push({ width, format: 'avif', data: await sharp(base).avif({ quality: 50 }).toBuffer(), watermarked: !!watermark });
    } catch { /* AVIF optional */ }
  }
  return out;
}
