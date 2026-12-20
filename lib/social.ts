import { unstable_cache, revalidateTag } from 'next/cache';
import { q } from './db';

// Social profile links shown in the footer. Set them at /admin/social (no redeploy), or with SOCIAL_X_URL etc. in the environment.
export const SOCIAL = [
  { key: 'x', label: 'X', hosts: ['x.com', 'twitter.com'], env: 'SOCIAL_X_URL', hint: 'https://x.com/yourhandle' },
  { key: 'facebook', label: 'Facebook', hosts: ['facebook.com', 'fb.com', 'fb.me'], env: 'SOCIAL_FACEBOOK_URL', hint: 'https://facebook.com/yourpage' },
  { key: 'instagram', label: 'Instagram', hosts: ['instagram.com'], env: 'SOCIAL_INSTAGRAM_URL', hint: 'https://instagram.com/yourhandle' },
  { key: 'youtube', label: 'YouTube', hosts: ['youtube.com', 'youtu.be'], env: 'SOCIAL_YOUTUBE_URL', hint: 'https://youtube.com/@yourchannel' },
  { key: 'whatsapp', label: 'WhatsApp', hosts: ['whatsapp.com', 'wa.me'], env: 'SOCIAL_WHATSAPP_URL', hint: 'https://whatsapp.com/channel/…' },
  { key: 'telegram', label: 'Telegram', hosts: ['t.me', 'telegram.me'], env: 'SOCIAL_TELEGRAM_URL', hint: 'https://t.me/yourchannel' },
] as const;
export type SocialKey = (typeof SOCIAL)[number]['key'];
export type SocialLinks = Partial<Record<SocialKey, string>>;

/** Only an https address on the platform's own domain is accepted; anything else is dropped. */
export function cleanSocial(key: string, raw: unknown): string | null {
  const p = SOCIAL.find((s) => s.key === key);
  if (!p || typeof raw !== 'string') return null;
  let u: URL; try { u = new URL(raw.trim().startsWith('http') ? raw.trim() : `https://${raw.trim()}`); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
  if (u.protocol !== 'https:' || !p.hosts.some((h) => host === h || host.endsWith('.' + h))) return null;
  return u.toString().slice(0, 300);
}

export const getSocial = unstable_cache(async (): Promise<SocialLinks> => {
  const row = (await q<{ value: SocialLinks }>("select value from settings where key = 'social_links'").catch(() => []))[0]?.value ?? {};
  const out: SocialLinks = {};
  for (const s of SOCIAL) { const v = cleanSocial(s.key, row[s.key] ?? process.env[s.env]); if (v) out[s.key] = v; }
  return out;
}, ['social-links'], { revalidate: 300, tags: ['social'] });
export const refreshSocial = () => revalidateTag('social');
