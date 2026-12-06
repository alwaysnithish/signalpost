import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
// Storage adapter (local disk). Public media and PRIVATE evidence live in separate folders.
// Evidence is never served publicly. To move to object storage later, change these functions only.
export const mediaDir = () => process.env.MEDIA_DIR || path.join(process.cwd(), 'storage', 'media');
export const evidenceDir = () => process.env.EVIDENCE_DIR || path.join(process.cwd(), 'storage', 'evidence');

export async function putObject(key: string, data: Buffer) {
  await mkdir(mediaDir(), { recursive: true });
await writeFile(path.join(mediaDir(), key), new Uint8Array(data), { flag: 'wx' });
}
export const getObject = (key: string) => readFile(path.join(mediaDir(), key));
export const safeKey = (k: string) => /^[a-f0-9]{32}(-\d{3,4})?\.(jpg|png|webp|avif|mp4|webm|gif|svg|pdf|doc|docx|xlsx|pptx)$/.test(k);

export async function putEvidence(key: string, data: Buffer) {
  await mkdir(evidenceDir(), { recursive: true });
await writeFile(path.join(evidenceDir(), key), new Uint8Array(data), { flag: 'wx' });
}
export const getEvidence = (key: string) => readFile(path.join(evidenceDir(), key));
export const safeEvidenceKey = (k: string) => /^[a-f0-9]{32}\.(pdf|jpg|png)$/.test(k);
