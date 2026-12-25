import { S3Client, PutObjectCommand, HeadObjectCommand, HeadBucketCommand, GetObjectCommand, DeleteObjectCommand, ListObjectVersionsCommand } from '@aws-sdk/client-s3';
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

/** Remove a file from the bucket for good: every stored version of the key, not just a hide marker. Returns false when the bucket refused. */
export async function purgeObject(key: string): Promise<boolean> {
  try {
    let KeyMarker: string | undefined;
    let VersionIdMarker: string | undefined;

    do {
      const page = await s3().send(new ListObjectVersionsCommand({
        Bucket: Bucket(),
        Prefix: key,
        MaxKeys: 1000,
        ...(KeyMarker ? { KeyMarker } : {}),
        ...(VersionIdMarker ? { VersionIdMarker } : {}),
      }));

      const versions = [
        ...(page.Versions ?? []),
        ...(page.DeleteMarkers ?? []),
      ].filter((v) => v.Key === key && v.VersionId);

      for (const v of versions) {
        await s3().send(new DeleteObjectCommand({
          Bucket: Bucket(),
          Key: key,
          VersionId: v.VersionId,
        }));
      }

      if (!page.IsTruncated) break;
      if (!page.NextKeyMarker) return false;

      KeyMarker = page.NextKeyMarker;
      VersionIdMarker = page.NextVersionIdMarker;
    } while (true);

    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Everything below keeps uploads working in the real world: server-side uploads (documents, SVG, files that skip the browser path),
// a verification step that tolerates a slow or restricted bucket, and a diagnostic that tells an admin exactly what is misconfigured.
// ---------------------------------------------------------------------------------------------------------------------------------
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export type S3ErrorInfo = { code: string; status: number | null; message: string };
export function s3ErrorInfo(e: unknown): S3ErrorInfo {
  const x = e as { name?: string; Code?: string; $metadata?: { httpStatusCode?: number }; message?: string };
  return { code: x?.Code || x?.name || 'Error', status: x?.$metadata?.httpStatusCode ?? null, message: String(x?.message ?? e).slice(0, 300) };
}

/** Server-side upload straight into the bucket (never to disk or the database). Used for documents, sanitized SVG and processed images. */
export async function putObjectServer(key: string, body: Buffer, contentType: string, opts: { disposition?: string } = {}) {
  await s3().send(new PutObjectCommand({ Bucket: Bucket(), Key: key, Body: body, ContentType: contentType, CacheControl: CACHE_CONTROL, ...(opts.disposition ? { ContentDisposition: opts.disposition } : {}) }));
  return publicUrlFor(key);
}

const MIME_BY_EXT: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', webm: 'video/webm' };

/**
 * Confirms that the browser's upload really is in the bucket. Asks the bucket directly (retrying, because a just-written object can take a moment);
 * if the application key may not read objects, falls back to asking the public CDN address instead of failing the upload.
 */
export async function verifyObject(key: string): Promise<{ size: number; type: string; versionId?: string; via: 's3' | 'cdn' }> {
  let last: unknown;
  for (let i = 0; i < 4; i++) {
    try { return { ...(await headObject(key)), via: 's3' }; }
    catch (e) { last = e; if (s3ErrorInfo(e).status === 403) break; await sleep(350 * (i + 1)); }
  }
  const r = await fetch(publicUrlFor(key), { method: 'HEAD', signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (r?.ok) {
    const type = r.headers.get('content-type') ?? MIME_BY_EXT[key.split('.').pop() ?? ''] ?? '';
    return { size: Number(r.headers.get('content-length') ?? 0), type, via: 'cdn' };
  }
  throw last ?? new Error('not found');
}

/** Like readHead, but falls back to a Range request on the public address. */
export async function readHeadSafe(key: string, bytes = 4096): Promise<Uint8Array> {
  try { return await readHead(key, bytes); } catch { /* try the CDN */ }
  const r = await fetch(publicUrlFor(key), { headers: { range: `bytes=0-${bytes - 1}` }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`cdn ${r.status}`);
  return new Uint8Array((await r.arrayBuffer()).slice(0, bytes));
}

export type Check = { name: string; ok: boolean; detail: string };
/** Admin diagnostic: walks through every step of an upload and playback and reports which one breaks. */
export async function s3Diagnose(siteOrigin: string): Promise<Check[]> {
  const out: Check[] = [];
  const add = (name: string, ok: boolean, detail: string) => { out.push({ name, ok, detail }); return ok; };
  const missing = ['S3_ENDPOINT', 'S3_REGION', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'S3_BUCKET_NAME', 'S3_PUBLIC_URL'].filter((k) => !process.env[k]);
  if (!add('Settings present', missing.length === 0, missing.length ? `Missing: ${missing.join(', ')}` : `${process.env.S3_BUCKET_NAME} @ ${process.env.S3_ENDPOINT}, public ${s3Base()}`)) return out;
  try { await s3().send(new HeadBucketCommand({ Bucket: Bucket() })); add('Bucket reachable with this key', true, 'HeadBucket OK'); }
  catch (e) { const i = s3ErrorInfo(e); add('Bucket reachable with this key', false, `${i.code} (${i.status}). Check S3_BUCKET_NAME, the endpoint region, and that the application key is allowed on this bucket.`); return out; }

  const key = `uploads/diagnostics/${randomBytes(8).toString('hex')}.mp4`;
  const bytes = Buffer.alloc(64 * 1024, 7); // 64 KB of data, enough to test ranges
  let versionId: string | undefined;
  try {
    const { uploadUrl, headers } = await presignPut(key, 'video/mp4', bytes.length);
    // 1. CORS: would a browser on this site be allowed to PUT?
    const pre = await fetch(uploadUrl, { method: 'OPTIONS', headers: { origin: siteOrigin, 'access-control-request-method': 'PUT', 'access-control-request-headers': 'content-type,cache-control' }, signal: AbortSignal.timeout(8000) }).catch(() => null);
    const allowOrigin = pre?.headers.get('access-control-allow-origin');
    add('Bucket CORS allows browser uploads from this site', !!pre && pre.status < 300 && (allowOrigin === '*' || allowOrigin === siteOrigin), pre ? `preflight ${pre.status}, allow-origin: ${allowOrigin ?? '(none)'}. Add the CORS rule from SETUP.md to the bucket.` : 'preflight could not be sent');
    // 2. The presigned PUT itself
    const put = await fetch(uploadUrl, { method: 'PUT', headers, body: new Uint8Array(bytes), signal: AbortSignal.timeout(20000) });
    if (!add('Presigned upload accepted', put.ok, put.ok ? `PUT ${put.status}` : `PUT ${put.status}: ${(await put.text()).slice(0, 200)}`)) return out;
    // 3. Can the server confirm the object? (This is the step behind the 409 "file did not arrive".)
    try { const h = await headObject(key); versionId = h.versionId; add('Server can confirm the uploaded file', h.size === bytes.length, `HeadObject size ${h.size}, type ${h.type}`); }
    catch (e) { const i = s3ErrorInfo(e); add('Server can confirm the uploaded file', false, `${i.code} (${i.status}). The application key needs the readFiles capability; RawSignal falls back to the CDN, so this is a warning, not a blocker.`); }
    // 4. The public address
    const get = await fetch(publicUrlFor(key), { signal: AbortSignal.timeout(10000) }).catch(() => null);
    add('Public address serves the file', !!get?.ok, get ? `${get.status}, ${get.headers.get('content-type')}` : 'no response');
    // 5. Range requests (video seeking)
    const rng = await fetch(publicUrlFor(key), { headers: { range: 'bytes=1000-1999' }, signal: AbortSignal.timeout(10000) }).catch(() => null);
    const cr = rng?.headers.get('content-range'); const len = rng ? (await rng.arrayBuffer()).byteLength : 0;
    add('Range requests work (video seeking)', rng?.status === 206 && len === 1000 && !!cr, rng ? `status ${rng.status}, content-range ${cr ?? '(none)'}, ${len} bytes. ${rng.status === 200 ? 'The CDN ignored the Range header: use the Worker from SETUP.md.' : ''}` : 'no response');
    add('Public address sends Accept-Ranges', /bytes/i.test(get?.headers.get('accept-ranges') ?? rng?.headers.get('accept-ranges') ?? ''), get?.headers.get('accept-ranges') ?? '(none)');
  } catch (e) {
    add('Diagnostic', false, s3ErrorInfo(e).message);
  } finally {
    await deleteObject(key, versionId);
  }
  return out;
}
