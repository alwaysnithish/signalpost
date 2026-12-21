import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { q } from './db';

// Storage adapter. Public media and PRIVATE evidence live in separate buckets and evidence is never served publicly.
//
// Every file is saved in Postgres (table storage_blobs) and also written to disk as a cache. Reads try the disk first and fall back to
// the database, re-creating the disk copy. That makes uploads survive redeploys on hosts with a temporary disk (Render, Railway, Fly).
//   MEDIA_STORE=disk     keep the old disk-only behaviour (use this only when MEDIA_DIR is a persistent volume)
//   DB_BLOB_MAX_MB=64    files larger than this skip the database; send big videos to the S3 bucket instead
export const mediaDir = () => process.env.MEDIA_DIR || path.join(process.cwd(), 'storage', 'media');
export const evidenceDir = () => process.env.EVIDENCE_DIR || path.join(process.cwd(), 'storage', 'evidence');
const useDb = () => process.env.MEDIA_STORE !== 'disk';
const dbMax = () => Number(process.env.DB_BLOB_MAX_MB || 64) * 1024 * 1024;

async function put(bucket: 'media' | 'evidence', dir: string, key: string, data: Buffer) {
  if (useDb()) {
    if (data.length <= dbMax()) {
      await q('insert into storage_blobs (bucket, key, data, size_bytes) values ($1, $2, $3, $4) on conflict (bucket, key) do nothing', [bucket, key, data, data.length]);
    } else {
      console.warn(`storage: ${key} is ${(data.length / 1048576).toFixed(0)} MB, over DB_BLOB_MAX_MB; kept on disk only. Use the S3 bucket for large videos so it survives redeploys.`);
    }
  }
  try {
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, key), new Uint8Array(data), { flag: 'wx' });
  } catch (e) {
    // The disk copy is a cache. A failure here only matters in disk-only mode.
    if (!useDb()) throw e;
  }
}

async function get(bucket: 'media' | 'evidence', dir: string, key: string): Promise<Buffer> {
  try { return await readFile(path.join(dir, key)); } catch (e) { if (!useDb()) throw e; }
  const rows = await q<{ data: Buffer }>('select data from storage_blobs where bucket = $1 and key = $2', [bucket, key]);
  if (!rows[0]) throw Object.assign(new Error(`ENOENT: ${key}`), { code: 'ENOENT' });
  const buf = Buffer.from(rows[0].data);
  mkdir(dir, { recursive: true }).then(() => writeFile(path.join(dir, key), new Uint8Array(buf), { flag: 'wx' })).catch(() => {}); // rebuild the cache
  return buf;
}

export const putObject = (key: string, data: Buffer) => put('media', mediaDir(), key, data);
export const getObject = (key: string) => get('media', mediaDir(), key);
export const safeKey = (k: string) => /^[a-f0-9]{32}(-\d{3,4})?\.(jpg|png|webp|avif|mp4|webm|gif|svg|pdf|doc|docx|xlsx|pptx)$/.test(k);

export const putEvidence = (key: string, data: Buffer) => put('evidence', evidenceDir(), key, data);
export const getEvidence = (key: string) => get('evidence', evidenceDir(), key);
export const safeEvidenceKey = (k: string) => /^[a-f0-9]{32}\.(pdf|jpg|png)$/.test(k);
