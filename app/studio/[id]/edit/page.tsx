import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requireRole } from '@/lib/auth';
import { q } from '@/lib/db';
import { activeCategories } from '@/lib/articles';
import Editor from '@/components/Editor';
import DeleteStory from '@/components/DeleteStory';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Edit story' };
export default async function Page({ params }: { params: { id: string } }) {
  const u = await requireRole('writer', 'editor', 'publisher', 'admin');
  if (!/^[0-9a-f-]{36}$/.test(params.id)) notFound();
  const a = (await q<{ id: string; author_id: string; status: string; category_id: number; format: string; cover_id: string | null }>(
    'select id, author_id, status, category_id, format, cover_media_id as cover_id from articles where id = $1::uuid', [params.id]))[0];
  if (!a) notFound();
  const canEdit = (a.author_id === u.id && a.status === 'draft') || (['draft', 'review'].includes(a.status) && u.roles.some((r) => r === 'editor' || r === 'admin'));
  if (!canEdit) redirect(`/studio/${a.id}`);
  const translations = await q<{ lang: 'en' | 'te'; slug: string; title: string; summary: string | null; body_html: string; seo_description: string | null; seo_title: string | null; og_media_id: string | null; tags: string[] }>(
    'select lang, slug, title, summary, body_html, seo_description, seo_title, og_media_id, tags from article_translations where article_id = $1::uuid', [a.id]);
  const cats = await activeCategories();
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between"><Link href={`/studio/${a.id}`} className="text-sm text-[var(--bl)] underline">Back to the story</Link><DeleteStory id={a.id} /></div>
      <Editor cats={cats} initial={{ id: a.id, category_id: a.category_id, format: a.format, cover_id: a.cover_id, translations }} />
    </div>
  );
}
