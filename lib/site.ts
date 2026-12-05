/**
 * The site's public origin, with no domain written into the code.
 * 1) SITE_URL if set (recommended in production). 2) Otherwise the request's own host.
 * ALLOWED_HOSTS (comma list) protects against forged Host headers when SITE_URL is not set.
 */
export function originOf(h: Headers): string {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/+$/, '');
  let host = (h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000').split(',')[0].trim();
  const allowed = (process.env.ALLOWED_HOSTS ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (allowed.length && !allowed.includes(host.toLowerCase())) host = allowed[0];
  const local = /^(localhost|127\.|\[::1\])/.test(host);
  const proto = (h.get('x-forwarded-proto') ?? (local ? 'http' : 'https')).split(',')[0].trim();
  return `${proto}://${host}`;
}
