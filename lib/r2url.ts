// Pure URL helpers for R2 public addresses (no AWS SDK here, so this is safe to import anywhere, including the HTML sanitizer).
export const r2Base = () => (process.env.R2_PUBLIC_URL ?? '').trim().replace(/\/+$/, '');
/** True only for files this site uploaded to its own R2 bucket: <R2_PUBLIC_URL>/uploads/... with a plain path. */
export function isR2Url(u: unknown): u is string {
  const base = r2Base();
  return !!base && typeof u === 'string' && u.startsWith(base + '/uploads/') && /^[\w./-]+$/.test(u.slice(base.length + 1)) && !u.includes('..');
}
