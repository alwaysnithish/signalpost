import { S3Client, PutObjectCommand, HeadObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomBytes } from 'node:crypto';
import { MB } from './files';
import { r2Base } from './r2url';

// Cloudflare R2 over the S3 API. Env: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, R2_PUBLIC_URL.
// (R2_ENDPOINT is optional and only for testing against another S3-compatible server.)
export const r2Configured = () => !!(process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_BUCKET_NAME && process.env.R2_PUBLIC_URL);

const VIDEO_MAX = Number(process.env.R2_MAX_VIDEO_MB || process.env.MAX_VIDEO_MB || 500) * MB;
/** Images and videos only. The key's extension comes from this table, never from the file name. */
export const R2_TYPES: Record<string, { ext: string; kind: 'image' | 'video'; max: number }> = {
  'image/jpeg': { ext: 'jpg', kind: 'image', max: 12 * MB },
  'image/png': { ext: 'png', kind: 'image', max: 12 * MB },
  'image/webp': { ext: 'webp', kind: 'image', max: 12 * MB },
  'image/gif': { ext: 'gif', kind: 'image', max: 12 * MB },
  'video/mp4': { ext: 'mp4', kind: 'video', max: VIDEO_MAX },
  'video/webm': { ext: 'webm', kind: 'video', max: VIDEO_MAX },
};
export const CACHE_CONTROL = 'public, max-age=31536000, immutable';
export const PRESIGN_SECONDS = 300;

let client: S3Client | null = null;
const s3 = () => (client ??= new S3Client({
  region: 'auto',
  endpoint: process.env.R2_ENDPOINT || `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  forcePathStyle: true,
  credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID!, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY! },
  // R2 does not accept the SDK's newer default CRC32 checksum on a browser PUT.
  requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
}));
const Bucket = () => process.env.R2_BUCKET_NAME!;

export function newKey(ext: string, now = new Date()) {
  return `uploads/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${randomBytes(16).toString('hex')}.${ext}`;
}
export const publicUrlFor = (key: string) => `${r2Base()}/${key}`;

/**
 * A 5-minute presigned PUT. Content-Type, Cache-Control (and Content-Length when the size is known) are part of the signature,
 * so R2 itself rejects an upload that tries to change them. The browser must send the returned headers unchanged.
 */
export async function presignPut(key: string, contentType: string, size?: number) {
  const cmd = new PutObjectCommand({ Bucket: Bucket(), Key: key, ContentType: contentType, CacheControl: CACHE_CONTROL, ...(size ? { ContentLength: size } : {}) });
  const signable = new Set(['content-type', 'cache-control', ...(size ? ['content-length'] : [])]);
  const uploadUrl = await getSignedUrl(s3(), cmd, { expiresIn: PRESIGN_SECONDS, signableHeaders: signable });
  return { uploadUrl, headers: { 'Content-Type': contentType, 'Cache-Control': CACHE_CONTROL } };
}
export async function headObject(key: string) {
  const r = await s3().send(new HeadObjectCommand({ Bucket: Bucket(), Key: key }));
  return { size: Number(r.ContentLength ?? 0), type: r.ContentType ?? '' };
}
/** First bytes of an object, to check what the file really is (the file itself never passes through this server). */
export async function readHead(key: string, bytes = 4096): Promise<Uint8Array> {
  const r = await s3().send(new GetObjectCommand({ Bucket: Bucket(), Key: key, Range: `bytes=0-${bytes - 1}` }));
  return r.Body ? await r.Body.transformToByteArray() : new Uint8Array();
}
export const deleteObject = (key: string) => s3().send(new DeleteObjectCommand({ Bucket: Bucket(), Key: key })).catch(() => {});
