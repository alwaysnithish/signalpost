import { q } from './db';
import { normalizeSlug, validateSlug } from './slug';
import { sanitize } from './sanitize';
import { firstMedia } from './cover';

export const FORMATS = ['article', 'short', 'image', 'video', 'digest', 'live', 'cricket', 'locality', 'poll'];
export type TranslationIn = { lang: 'en' | 'te'; title: string; slug: string; summary: string; seo: string; seo_title: string; og_id: string | null; body_html: string; tags: string[] };
export type ParsedInput = { category_id: number; format: string; cover_id: string | null; translations: TranslationIn[] } | { error: string };
export const parseTags = (raw: unknown): string[] => {
  const list = Array.isArray(raw) ? raw.map(String) : String(raw ?? '').split(/[,\s]+/);
  const out: string[] = [];
  for (const t of list) { const c = t.trim().replace(/^#+/, '').toLowerCase().slice(0, 30); if (c && /^[\p{L}\p{N}_-]+$/u.test(c) && !out.includes(c)) out.push(c); }
  return out.slice(0, 8);
};

export async function parseArticleInput(b: any): Promise<ParsedInput> {
  if (!b || !Number.isInteger(b.category_id)) return { error: 'Choose a category.' };
  const format = b.format ?? 'article';
  if (!FORMATS.includes(format)) return { error: 'Unknown format.' };
  const cats = await q<{ id: number; slug: string }>('select id, slug from categories');
  if (!cats.some((c) => c.id === b.category_id)) return { error: 'Unknown category.' };
  if (!Array.isArray(b.translations) || !b.translations.length) return { error: 'Write a title in at least one language.' };

  // A cover must be a real uploaded image. Anything else is ignored.
  let cover_id: string | null = null;
  if (typeof b.cover_id === 'string' && /^[0-9a-f-]{36}$/.test(b.cover_id)) {
    const ok = await q('select 1 from media_assets where id = $1::uuid and mime like $2', [b.cover_id, 'image/%']);
    if (ok.length) cover_id = b.cover_id;
  }

  const seen = new Set<string>();
  const out: TranslationIn[] = [];
  for (const t of b.translations) {
    const lang = t.lang;
    if ((lang !== 'en' && lang !== 'te') || seen.has(lang)) return { error: 'Each language may appear once.' };
    const title = String(t.title ?? '').trim();
    if (!title) continue;
    if (title.length > 200) return { error: 'Titles can be up to 200 characters.' };
    seen.add(lang);
    const slug = normalizeSlug(String(t.slug || title)).slice(0, 120);
    const bad = validateSlug(slug, cats.map((c) => c.slug));
    if (bad) return { error: `${lang}: ${bad}` };
    out.push({
      lang, title, slug,
      summary: String(t.summary ?? '').trim().slice(0, 500),
      seo: String(t.seo ?? '').trim().slice(0, 320),
      seo_title: String(t.seo_title ?? '').trim().slice(0, 120),
      og_id: typeof t.og_id === 'string' && /^[0-9a-f-]{36}$/.test(t.og_id) ? t.og_id : null,
      body_html: sanitize(String(t.body_html ?? '')),
      tags: parseTags(t.tags),
    });
  }
  if (!out.length) return { error: 'Write a title in at least one language.' };
  // A custom sharing image must be a real uploaded image; anything else is dropped.
  for (const t of out) if (t.og_id && !(await q('select 1 from media_assets where id = $1::uuid and mime like $2', [t.og_id, 'image/%'])).length) t.og_id = null;
  // No separate cover upload needed: unless a cover was chosen, the first image in the post (or the poster of its first video) is the cover.
  if (!cover_id) {
    for (const t of out) {
      const m = firstMedia(t.body_html);
      if (!m) continue;
      const id = m.kind === 'image' ? m.id : (m.poster ?? (await q<{ poster_id: string | null }>('select poster_id from media_assets where id = $1::uuid', [m.id]))[0]?.poster_id ?? null);
      if (id && (await q('select 1 from media_assets where id = $1::uuid and mime like $2', [id, 'image/%'])).length) { cover_id = id; break; }
    }
  }
  return { category_id: b.category_id, format, cover_id, translations: out };
}
