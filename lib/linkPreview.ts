import dns from 'node:dns/promises';
import net from 'node:net';

// Fetches a page's title, description and site name for a link card. Server-side fetching of user-supplied URLs is a classic
// abuse route (SSRF), so: https/http only, standard ports only, every hop re-checked, private/internal addresses refused,
// short timeout, small body, no cookies.
export type Preview = { url: string; title: string; description: string; site: string };

export function isPrivateIp(ip: string): boolean {
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    if (v.startsWith('::ffff:')) return isPrivateIp(v.slice(7));
    return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe8') || v.startsWith('fe9') || v.startsWith('fea') || v.startsWith('feb');
  }
  const p = ip.split('.').map(Number);
  if (p.length !== 4 || p.some((n) => !(n >= 0 && n <= 255))) return true;
  return p[0] === 0 || p[0] === 10 || p[0] === 127 || (p[0] === 100 && p[1] >= 64 && p[1] <= 127) || (p[0] === 169 && p[1] === 254)
    || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168) || (p[0] === 192 && p[1] === 0) || p[0] >= 224;
}
async function assertPublic(u: URL) {
  if (!/^https?:$/.test(u.protocol) || (u.port && u.port !== '80' && u.port !== '443') || u.username || u.password) throw new Error('blocked');
  if (net.isIP(u.hostname)) { if (isPrivateIp(u.hostname)) throw new Error('blocked'); return; }
  const addrs = await dns.lookup(u.hostname, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) throw new Error('blocked');
}
const meta = (html: string, key: string) => {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*>`, 'i');
  const tag = re.exec(html)?.[0]; if (!tag) return '';
  return /content=["']([^"']*)["']/i.exec(tag)?.[1] ?? '';
};
const dec = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

export async function fetchPreview(raw: string): Promise<Preview | null> {
  let url: URL; try { url = new URL(raw); } catch { return null; }
  for (let hop = 0; hop < 4; hop++) {
    await assertPublic(url);
    const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(4000), headers: { 'user-agent': 'SignalPostLinkPreview/1.0', accept: 'text/html' } });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) { url = new URL(res.headers.get('location')!, url); continue; }
    if (!res.ok || !/text\/html|application\/xhtml/i.test(res.headers.get('content-type') ?? '')) return null;
    const reader = res.body?.getReader(); if (!reader) return null;
    let html = '', bytes = 0;
    while (bytes < 400_000) { const { done, value } = await reader.read(); if (done) break; bytes += value.length; html += new TextDecoder().decode(value, { stream: true }); if (/<\/head>/i.test(html)) break; }
    reader.cancel().catch(() => {});
    const title = dec(meta(html, 'og:title') || meta(html, 'twitter:title') || /<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] || '');
    const description = dec(meta(html, 'og:description') || meta(html, 'description') || meta(html, 'twitter:description'));
    const site = dec(meta(html, 'og:site_name')) || url.hostname.replace(/^www\./, '');
    if (!title) return null;
    return { url: url.toString(), title: title.slice(0, 160), description: description.slice(0, 240), site: site.slice(0, 80) };
  }
  return null;
}
