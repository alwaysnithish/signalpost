import { NextRequest } from 'next/server';
import { q } from '@/lib/db';
import { publicUrlFor } from '@/lib/s3';
import { s3Base } from '@/lib/s3url';

export const dynamic = 'force-dynamic';
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

// A bare page with just one file, made to sit inside an <iframe> on any website: /embed/<media id>
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const m = /^[0-9a-f-]{36}$/.test(params.id)
    ? (await q<{ storage_key: string; mime: string; alt: string | null; filename: string | null; poster_id: string | null }>('select storage_key, mime, alt, filename, poster_id from media_assets where id = $1::uuid', [params.id]).catch(() => []))[0]
    : null;
  if (!m || !s3Base() || !/^uploads\//.test(m.storage_key)) return new Response('Not found', { status: 404 });
  const url = publicUrlFor(m.storage_key);
  let poster = '';
  if (m.poster_id) { const p = (await q<{ storage_key: string }>('select storage_key from media_assets where id = $1::uuid', [m.poster_id]))[0]; if (p) poster = publicUrlFor(p.storage_key); }
  const body = m.mime.startsWith('video/')
    ? `<video controls playsinline preload="metadata" controlsList="nodownload"${poster ? ` poster="${esc(poster)}"` : ''} src="${esc(url)}"></video>`
    : m.mime.startsWith('image/') ? `<img src="${esc(url)}" alt="${esc(m.alt ?? '')}">`
    : `<a class="file" href="${esc(url)}" target="_blank" rel="noopener">${esc(m.filename ?? 'Open the file')}</a>`;
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(m.alt ?? m.filename ?? 'RawSignal media')}</title>
<style>html,body{margin:0;height:100%;background:#000;color:#fff;font:16px system-ui,sans-serif}body{display:grid;place-items:center}video,img{max-width:100%;max-height:100vh;width:100%;height:100%;object-fit:contain;background:#000}.file{color:#fff;padding:1rem}</style>${body}`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}
