import { q } from './db';

// PRIVATE verification evidence only (documents sent with a correction or support request). It is never served publicly,
// so it must not sit in the public media bucket; it is kept in Postgres and read back only by staff routes.
// Pictures, videos and documents that appear on the site are NOT stored here: they live in the S3 bucket (see lib/s3.ts).
export async function putEvidence(key: string, data: Buffer) {
  await q("insert into storage_blobs (bucket, key, data, size_bytes) values ('evidence', $1, $2, $3) on conflict (bucket, key) do nothing", [key, data, data.length]);
}
export async function getEvidence(key: string): Promise<Buffer> {
  const rows = await q<{ data: Buffer }>("select data from storage_blobs where bucket = 'evidence' and key = $1", [key]);
  if (!rows[0]) throw Object.assign(new Error(`ENOENT: ${key}`), { code: 'ENOENT' });
  return Buffer.from(rows[0].data);
}
export const safeEvidenceKey = (k: string) => /^[a-f0-9]{32}\.(pdf|jpg|png)$/.test(k);
