export function maskIp(ip: string): string | null {
  if (ip.includes(':')) return ip.split(':').slice(0, 3).join(':') + ':x:x';
  const p = ip.split('.');
  return p.length === 4 ? `${p[0]}.${p[1]}.x.x` : null;
}
export const deviceOf = (ua: string) => (/ipad|tablet/i.test(ua) ? 'tablet' : /mobi|android|iphone/i.test(ua) ? 'mobile' : 'desktop');
export function refHost(r: unknown): string | null {
  try { return typeof r === 'string' && r ? new URL(r).hostname.slice(0, 100) : null; } catch { return null; }
}
