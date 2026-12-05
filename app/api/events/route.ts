import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { q } from '@/lib/db';
import { allow } from '@/lib/ratelimit';
import { maskIp, deviceOf, refHost } from '@/lib/net';

const hdr = (r: NextRequest, k: string) => { const v = r.headers.get(k); try { return v ? decodeURIComponent(v) : null; } catch { return null; } };

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null);
  if (!b || !['view', 'read', 'share'].includes(b.kind)) return NextResponse.json({ error: 'Invalid event.' }, { status: 400 });
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || '0.0.0.0';
  const h = createHash('sha256').update(ip + (process.env.IP_HASH_SALT ?? '')).digest('hex').slice(0, 32);
  if (!(await allow(`ev:${h}`, 120, 60))) return NextResponse.json({ error: 'Too many events.' }, { status: 429 });
  const ua = req.headers.get('user-agent') ?? '';
  const dk = createHash('sha256').update(ip + '|' + ua + (process.env.IP_HASH_SALT ?? '')).digest('hex').slice(0, 24);
  const article0 = typeof b.article === 'string' && /^[0-9a-f-]{36}$/.test(b.article) ? b.article : null;
  // Server-side guard: the same reader counts once per story per 30 minutes (views and reads separately).
  if (article0 && b.kind !== 'share' && !(await allow(`dup:${b.kind}:${article0}:${dk}`, 1, 1800))) return NextResponse.json({ ok: true, duplicate: true });
  const consent = b.consent === true; // declined = anonymous counts only: no visitor id, no IP fields
  const article = typeof b.article === 'string' && /^[0-9a-f-]{36}$/.test(b.article) ? b.article : null;
  await q(
    `insert into analytics_events(article_id, kind, visitor, ip_masked, ip_hash, country, region, city, device, ref)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [article, b.kind, consent && typeof b.visitor === 'string' ? b.visitor.slice(0, 40) : null,
     consent ? maskIp(ip) : null, consent ? h : null,
     hdr(req, 'x-vercel-ip-country'), hdr(req, 'x-vercel-ip-country-region'), hdr(req, 'x-vercel-ip-city'),
     deviceOf(req.headers.get('user-agent') ?? ''), refHost(b.ref)]);
  return NextResponse.json({ ok: true });
}
