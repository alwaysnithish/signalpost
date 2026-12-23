// Pure URL helpers for the public address of the media bucket (no AWS SDK here, so this is safe to import anywhere,
// including the HTML sanitizer and client code).
//
// S3_PUBLIC_URL is where readers fetch files from, with no trailing slash. It can be a bare domain or include a path:
//   https://cdn.example.com                    Cloudflare in front of Backblaze B2, with a rewrite rule to /file/<bucket>
//   https://cdn.example.com/file/my-bucket     Cloudflare in front of B2's native address (no rewrite needed)
//   https://f004.backblazeb2.com/file/my-bucket   B2's own address
// Files are always stored under "uploads/", so a file's address is <S3_PUBLIC_URL>/uploads/<year>/<month>/<name>.
const trim = (u: string) => u.trim().replace(/\/+$/, '');
export const s3Base = () => trim(process.env.S3_PUBLIC_URL ?? '');
/** Earlier public addresses (for example a previous Cloudflare R2 domain) whose posts must keep working. Comma separated. */
export const s3LegacyBases = () => (process.env.S3_LEGACY_PUBLIC_URLS ?? '').split(',').map(trim).filter(Boolean);

const PATH = /^[\w./-]+$/;
const under = (u: string, base: string) => !!base && u.startsWith(base + '/uploads/') && PATH.test(u.slice(base.length + 1)) && !u.includes('..');
/** True only for files this site uploaded to its own bucket: <S3_PUBLIC_URL>/uploads/... with a plain path. */
export function isS3Url(u: unknown): u is string {
  return typeof u === 'string' && (under(u, s3Base()) || s3LegacyBases().some((b) => under(u, b)));
}

// ---- Addresses that survive a change of CDN domain ------------------------------------------------------------------------
// A file's identity is its key (uploads/<year>/<month>/<32 hex>.<ext>); the host in front of it can change (a new Cloudflare Worker, a custom
// domain, Backblaze's own address). Anything that looks like one of our files on a known storage/CDN host is re-pointed at the current S3_PUBLIC_URL,
// so older posts and media rows keep working after the domain changes.
const KEY = /^\/(?:file\/[\w.-]+\/)?(uploads\/\d{4}\/\d{2}\/[0-9a-f]{32}\.(?:jpe?g|png|webp|gif|mp4|webm|svg|pdf|docx?|xlsx|pptx))$/i;
const KNOWN_HOST = /(?:\.backblazeb2\.com|\.workers\.dev|\.pages\.dev|\.r2\.dev|\.r2\.cloudflarestorage\.com)$/i;
const hostOf = (u: string) => { try { return new URL(u).hostname.toLowerCase(); } catch { return ''; } };
export function normalizeS3Url<T extends string | null | undefined>(u: T): T | string {
  if (!u || typeof u !== 'string' || !s3Base()) return u;
  try {
    const x = new URL(u);
    if (x.protocol !== 'https:') return u;
    const own = [s3Base(), ...s3LegacyBases()].map(hostOf);
    const m = x.pathname.match(KEY);
    if (m && (KNOWN_HOST.test(x.hostname) || own.includes(x.hostname.toLowerCase()))) return `${s3Base()}/${m[1]}`;
  } catch { /* not a URL */ }
  return u;
}
/** Re-point every src / href / poster in a post's HTML that is one of our files. */
export const rewriteUploadUrls = (html: string) =>
  s3Base() ? html.replace(/\b(src|href|poster)=(["'])(https:\/\/[^"']+)\2/gi, (_m, a, q, url) => `${a}=${q}${normalizeS3Url(url.replace(/&amp;/g, '&'))}${q}`) : html;
