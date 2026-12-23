import { coverFromBody } from '@/lib/autoCover';
import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { invalidateFeeds } from '@/lib/feedCache';
import { getUser } from '@/lib/auth';
import { can } from '@/lib/policy';
import { audit } from '@/lib/audit';
import { parseArticleInput } from '@/lib/articleInput';

export async function POST(req: NextRequest) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  if (!can(u.roles, 'article.draft')) return NextResponse.json({ error: 'Your role cannot write articles.' }, { status: 403 });
  const parsed = await parseArticleInput(await req.json().catch(() => null));
  if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const cover = parsed.cover_id ?? (await coverFromBody(parsed.translations.map((t) => t.body_html).join('\n')));
  try {
    const r = await q<{ article_id: string }>(
      `with a as (insert into articles(category_id, format, author_id, cover_media_id) values ($1, $2, $3, $4::uuid) returning id)
       insert into article_translations(article_id, lang, slug, title, summary, body_html, seo_description, seo_title, og_media_id, tags)
       select a.id, t->>'lang', t->>'slug', t->>'title', t->>'summary', t->>'body_html', t->>'seo', nullif(t->>'seo_title',''), nullif(t->>'og_id','')::uuid,
         coalesce((select array_agg(x) from jsonb_array_elements_text(t->'tags') x), '{}') from a, jsonb_array_elements($5::jsonb) t
       returning article_id`,
      [parsed.category_id, parsed.format, u.id, cover, JSON.stringify(parsed.translations)]);
    await audit(u.id, 'article.create', r[0].article_id);
    invalidateFeeds();
    return NextResponse.json({ id: r[0].article_id }, { status: 201 });
  } catch (e) {
    if ((e as { code?: string }).code === '23505') return NextResponse.json({ error: 'That address (slug) is already used in this language.' }, { status: 409 });
    return NextResponse.json({ error: 'Could not save the article.' }, { status: 500 });
  }
}
