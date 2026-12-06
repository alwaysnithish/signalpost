import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { allow } from '@/lib/ratelimit';
import { fetchPreview } from '@/lib/linkPreview';

export const runtime = 'nodejs';
// Used by the editor's "Insert link" dialog to build a link card. Writers only; every fetch is SSRF-guarded (see lib/linkPreview.ts).
export async function GET(req: NextRequest) {
  const u = await getUser();
  if (!u || !u.roles.some((r) => ['writer', 'editor', 'publisher', 'admin'].includes(r))) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const url = req.nextUrl.searchParams.get('url') ?? '';
  if (!/^https?:\/\/[^\s]{4,2000}$/.test(url)) return NextResponse.json({ error: 'Enter a full web address.' }, { status: 400 });
  if (!(await allow(`lp:${u.id}`, 40, 3600))) return NextResponse.json({ error: 'Too many previews. Try later.' }, { status: 429 });
  const cached = (await q<{ data: unknown }>("select data from link_previews where url = $1 and fetched_at > now() - interval '7 days'", [url]).catch(() => []))[0];
  if (cached) return NextResponse.json({ preview: cached.data });
  let preview = null;
  try { preview = await fetchPreview(url); } catch { return NextResponse.json({ error: 'That address cannot be previewed.' }, { status: 422 }); }
  if (!preview) return NextResponse.json({ preview: null });
  await q('insert into link_previews(url, data) values ($1, $2::jsonb) on conflict (url) do update set data = excluded.data, fetched_at = now()', [url, JSON.stringify(preview)]).catch(() => {});
  return NextResponse.json({ preview });
}
