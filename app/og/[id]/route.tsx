import { ImageResponse } from 'next/og';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NextRequest } from 'next/server';
import { q } from '@/lib/db';
import { config } from '@/lib/config';
import { MARK_PATH, MARK_VIEWBOX, WORD_VIEWBOX, WORD_ASPECT, WORD_RAW, WORD_PILL, WORD_LETTERS } from '@/lib/brandMark';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// A branded 1200x630 share card with the headline on it, for stories that have no photo. WhatsApp, Telegram, Facebook and X show it
// as the link preview. /og/<story number>?l=en|te
const font = (pkg: string, file: string) => readFileSync(join(process.cwd(), 'node_modules/@fontsource', pkg, 'files', file));
let fonts: { name: string; data: Buffer; weight: 600 | 700; style: 'normal' }[] | null = null;
const loadFonts = () => (fonts ??= [
  { name: 'Newsreader', data: font('newsreader', 'newsreader-latin-700-normal.woff'), weight: 700, style: 'normal' },
  { name: 'Inter', data: font('inter', 'inter-latin-600-normal.woff'), weight: 600, style: 'normal' },
  { name: 'Noto Serif Telugu', data: font('noto-serif-telugu', 'noto-serif-telugu-telugu-700-normal.woff'), weight: 700, style: 'normal' },
  { name: 'Noto Sans Telugu', data: font('noto-sans-telugu', 'noto-sans-telugu-telugu-600-normal.woff'), weight: 600, style: 'normal' },
]);

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const lang = req.nextUrl.searchParams.get('l') === 'te' ? 'te' : 'en';
  const n = /^\d{1,12}$/.test(params.id) ? Number(params.id) : 0;
  const liveSlug = req.nextUrl.searchParams.get('live');
  const live = liveSlug ? (await q<{ title: string; sport: string; started_at: string | null; created_at: string }>('select title, sport, started_at, created_at from live_events where slug = $1', [liveSlug]).catch(() => []))[0] : null;
  const r = live ? { title: live.title, lang: 'en', category: `Live · ${live.sport[0].toUpperCase()}${live.sport.slice(1)}`, published_at: live.started_at ?? live.created_at } : n ? (await q<{ title: string; lang: string; category: string | null; published_at: string }>(
    `select t.title, t.lang, a.published_at,
            (select case when t.lang = 'te' then c.name_te else c.name_en end from categories c where c.id = a.category_id) as category
     from articles a join article_translations t on t.article_id = a.id
     where a.public_id = $1::bigint and t.status = 'published' and a.status in ('published','corrected')
     order by (t.lang = $2) desc limit 1`, [n, lang]).catch(() => []))[0] : null;
  const te = r?.lang === 'te';
  const title = (r?.title ?? config.brand).trim();
  const clip = title.length > 150 ? title.slice(0, 147).trimEnd() + '…' : title;
  const size = (te ? 0.82 : 1) * (clip.length < 60 ? 74 : clip.length < 100 ? 64 : 54);
  const date = r ? new Date(r.published_at).toLocaleDateString(te ? 'te-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const host = (config.siteUrl || '').replace(/^https?:\/\//, '') || config.brand.toLowerCase();
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '60px 72px', color: '#fff', background: 'linear-gradient(135deg, #0a2fd0 0%, #0038fa 55%, #0a1f9c 100%)', fontFamily: 'Inter, Noto Sans Telugu' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            {/* White version of the logo on the brand-blue card */}
            <svg width="76" height="76" viewBox={MARK_VIEWBOX} style={{ marginRight: 22 }}><path d={MARK_PATH} fill="#fff" fillRule="evenodd" /></svg>
            <svg width={Math.round(58 * WORD_ASPECT)} height="58" viewBox={WORD_VIEWBOX}>
              <path d={WORD_RAW} fill="#fff" fillRule="evenodd" />
              <path d={WORD_PILL} fill="#fff" fillRule="evenodd" />
              <path d={WORD_LETTERS} fill="#0038fa" fillRule="evenodd" />
            </svg>
          </div>
          {r?.category ? <div style={{ display: 'flex', padding: '8px 22px', borderRadius: 999, border: '2px solid rgba(255,255,255,.55)', fontSize: 26, fontWeight: 600 }}>{r.category}</div> : null}
        </div>
        <div style={{ display: 'flex', flex: 1, alignItems: 'center', fontFamily: te ? 'Noto Serif Telugu' : 'Newsreader', fontSize: size, fontWeight: 700, lineHeight: te ? 1.5 : 1.16, letterSpacing: te ? 0 : -1.2 }}>{clip}</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 26, fontWeight: 600, color: 'rgba(255,255,255,.78)' }}>
          <div style={{ display: 'flex' }}>{host}</div>
          <div style={{ display: 'flex' }}>{date}</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts: loadFonts(), headers: { 'cache-control': 'public, max-age=3600, s-maxage=86400' } },
  );
}
