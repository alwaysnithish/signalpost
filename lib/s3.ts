import { S3Client, PutObjectCommand, HeadObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomBytes } from 'node:crypto';
import { MB } from './files';
import { s3Base } from './s3url';

// Any S3-compatible bucket; built and tested for Backblaze B2 with Cloudflare as the CDN in front of it. Env:
//   S3_ENDPOINT           e.g. https://s3.us-west-004.backblazeb2.com
//   S3_REGION             e.g. us-west-004  (the part of the endpoint between "s3." and ".backblazeb2.com")
//   S3_ACCESS_KEY_ID      the B2 application key ID
//   S3_SECRET_ACCESS_KEY  the B2 application key
//   S3_BUCKET_NAME        the bucket name
//   S3_PUBLIC_URL         where readers fetch files from (see lib/s3url.ts)
export const s3Configured = () => !!(process.env.S3_ENDPOINT && process.env.S3_REGION && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY && process.env.S3_BUCKET_NAME && process.env.S3_PUBLIC_URL);

const VIDEO_MAX = Number(process.env.S3_MAX_VIDEO_MB || process.env.MAX_VIDEO_MB || 500) * MB;
/** Images and videos only. The key's extension comes from this table, never from the file name. */
export const S3_TYPES: Record<string, { ext: string; kind: 'image' | 'video'; max: number }> = {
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
  region: process.env.S3_REGION,
  endpoint: process.env.S3_ENDPOINT,
  forcePathStyle: true, // https://<endpoint>/<bucket>/<key>: works on B2 without wildcard DNS or certificates
  credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY! },
  // Backblaze does not accept the SDK's newer default CRC32 checksum on a browser PUT.
  requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
}));
const Bucket = () => process.env.S3_BUCKET_NAME!;

export function newKey(ext: string, now = new Date()) {
  return `uploads/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${randomBytes(16).toString('hex')}.${ext}`;
}
export const publicUrlFor = (key: string) => `${s3Base()}/${key}`;

/**
 * A 5-minute presigned PUT. Content-Type, Cache-Control (and Content-Length when the size is known) are part of the signature,
 * so the storage service itself rejects an upload that tries to change them. The browser must send the returned headers unchanged.
 */
export async function presignPut(key: string, contentType: string, size?: number) {
  const cmd = new PutObjectCommand({ Bucket: Bucket(), Key: key, ContentType: contentType, CacheControl: CACHE_CONTROL, ...(size ? { ContentLength: size } : {}) });
  const signable = new Set(['content-type', 'cache-control', ...(size ? ['content-length'] : [])]);
  const uploadUrl = await getSignedUrl(s3(), cmd, { expiresIn: PRESIGN_SECONDS, signableHeaders: signable });
  return { uploadUrl, headers: { 'Content-Type': contentType, 'Cache-Control': CACHE_CONTROL } };
}
export async function headObject(key: string) {
  const r = await s3().send(new HeadObjectCommand({ Bucket: Bucket(), Key: key }));
  return { size: Number(r.ContentLength ?? 0), type: r.ContentType ?? '', versionId: r.VersionId };
}
/** First bytes of an object, to check what the file really is (the file itself never passes through this server). */
export async function readHead(key: string, bytes = 4096): Promise<Uint8Array> {
  const r = await s3().send(new GetObjectCommand({ Bucket: Bucket(), Key: key, Range: `bytes=0-${bytes - 1}` }));
  return r.Body ? await r.Body.transformToByteArray() : new Uint8Array();
}
/**
 * Backblaze buckets keep file versions: deleting a key without a version only hides it. Passing the version id removes the data for good,
 * which is what we want for a rejected upload.
 */
export const deleteObject = (key: string, versionId?: string) =>
  s3().send(new DeleteObjectCommand({ Bucket: Bucket(), Key: key, ...(versionId ? { VersionId: versionId } : {}) })).catch(() => {});
