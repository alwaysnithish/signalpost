import { coverFromBody } from '@/lib/autoCover';
import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { invalidateFeeds } from '@/lib/feedCache';
import { getUser } from '@/lib/auth';
import { can } from '@/lib/policy';
import { audit } from '@/lib/audit';
import { parseArticleInput } from '@/lib/articleInput';

const UUID = /^[0-9a-f-]{36}$/;

// Writers edit their own drafts. Editors and admins edit drafts and stories in review.
// Once approved or published, a story is changed only through the review/correction flow.
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  if (!UUID.test(params.id)) return NextResponse.json({ error: 'Invalid id.' }, { status: 400 });
  const a = (await q<{ author_id: string; status: string }>('select author_id, status from articles where id = $1::uuid', [params.id]))[0];
  if (!a) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const allowed = (a.author_id === u.id && a.status === 'draft' && can(u.roles, 'article.draft'))
    || (can(u.roles, 'article.edit') && ['draft', 'review'].includes(a.status));
  if (!allowed) return NextResponse.json({ error: 'This story can no longer be edited here.' }, { status: 403 });
  const parsed = await parseArticleInput(await req.json().catch(() => null));
  if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });

  // Keep a snapshot of the current version before changing it (at most one per minute, so autosave does not flood history).
  const last = (await q<{ at: string }>('select created_at as at from article_revisions where article_id = $1::uuid order by id desc limit 1', [params.id]))[0];
  if (!last || Date.now() - new Date(last.at).getTime() > 60_000) {
    const snap = (await q(
      `select a.category_id, a.format, coalesce(json_agg(json_build_object('lang', t.lang, 'slug', t.slug, 'title', t.title, 'summary', t.summary, 'body_html', t.body_html, 'seo', t.seo_description, 'tags', t.tags)) filter (where t.lang is not null), '[]') as translations
       from articles a left join article_translations t on t.article_id = a.id where a.id = $1::uuid group by a.id`, [params.id]))[0];
    await q('insert into article_revisions(article_id, snapshot, created_by) values ($1::uuid, $2::jsonb, $3::uuid)', [params.id, JSON.stringify(snap), u.id]);
  }

    const cover = parsed.cover_id ?? (await coverFromBody(parsed.translations.map((t) => t.body_html).join('\n')));
    await q('update articles set category_id = $2, format = $3, cover_media_id = $4::uuid, updated_at = now() where id = $1::uuid', [params.id, parsed.category_id, parsed.format, cover]);
  try {
    for (const t of parsed.translations) {
      await q(`insert into article_translations(article_id, lang, slug, title, summary, body_html, seo_description, seo_title, og_media_id, status, tags)
               values ($1::uuid, $2, $3, $4, $5, $6, $7, $9, $10::uuid, 'draft', coalesce((select array_agg(x) from jsonb_array_elements_text($8::jsonb) x), '{}'))
               on conflict (article_id, lang) do update set slug = excluded.slug, title = excluded.title, summary = excluded.summary,
                 body_html = excluded.body_html, seo_description = excluded.seo_description, seo_title = excluded.seo_title, og_media_id = excluded.og_media_id, tags = excluded.tags, updated_at = now()`,
        [params.id, t.lang, t.slug, t.title, t.summary || null, t.body_html, t.seo || null, JSON.stringify(t.tags), t.seo_title || null, t.og_id]);
    }
  } catch (e) {
    if ((e as { code?: string }).code === '23505') return NextResponse.json({ error: 'That address (slug) is already used in this language.' }, { status: 409 });
    return NextResponse.json({ error: 'Could not save.' }, { status: 500 });
  }
  await audit(u.id, 'article.edit', params.id);
  invalidateFeeds();
  return NextResponse.json({ ok: true, saved_at: new Date().toISOString() });
}

// Delete a story that has never been published (drafts, and stories still in review). Published stories are removed through the review page.
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  if (!UUID.test(params.id)) return NextResponse.json({ error: 'Invalid id.' }, { status: 400 });
  const a = (await q<{ author_id: string; status: string }>('select author_id, status from articles where id = $1::uuid', [params.id]))[0];
  if (!a) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const ok = (a.author_id === u.id && a.status === 'draft') || (u.roles.includes('admin') && ['draft', 'review'].includes(a.status));
  if (!ok) return NextResponse.json({ error: 'Only unpublished drafts can be deleted here.' }, { status: 403 });
  await q('delete from articles where id = $1::uuid', [params.id]);
  invalidateFeeds();
  await audit(u.id, 'article.delete', params.id);
  return NextResponse.json({ ok: true });
}
