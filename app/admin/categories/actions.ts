'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { q } from '@/lib/db';
import { invalidateFeeds } from '@/lib/feedCache';
import { requireRole } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { can } from '@/lib/policy';
import { normalizeSlug, validateSlug } from '@/lib/slug';

const done = (msg: string): never => { invalidateFeeds(); revalidatePath('/'); redirect('/admin/categories?msg=' + encodeURIComponent(msg)); };
async function admin() { const u = await requireRole('admin'); if (!can(u.roles, 'category.manage')) redirect('/account'); return u; }

export async function addCategory(fd: FormData) {
  const u = await admin();
  const slug = normalizeSlug(String(fd.get('slug') ?? '')), en = String(fd.get('name_en') ?? '').trim(), te = String(fd.get('name_te') ?? '').trim();
  const err = validateSlug(slug) ?? (!/^[a-z0-9-]+$/.test(slug) ? 'Category slugs use English letters, digits and hyphens.' : null) ?? (!en || !te ? 'Both names are required.' : null);
  if (err) done(err);
  if ((await q('select 1 from article_translations where slug=$1', [slug])).length) done('An article already uses that slug.');
  const r = await q<{ id: number }>('insert into categories(slug,name_en,name_te,sort_order) values($1,$2,$3,(select coalesce(max(sort_order),0)+1 from categories)) on conflict (slug) do nothing returning id', [slug, en, te]);
  if (!r[0]) done('That slug already exists.');
  await audit(u.id, 'category.add', slug);
  done('Category added.');
}
export async function toggleCategory(fd: FormData) {
  const u = await admin(); const id = Number(fd.get('id'));
  const r = await q<{ active: boolean }>('update categories set active = not active where id=$1 returning active', [id]);
  await audit(u.id, 'category.toggle', String(id), { active: r[0]?.active });
  done(r[0]?.active ? 'Category enabled.' : 'Category disabled.');
}
export async function renameCategory(fd: FormData) {
  const u = await admin(); const id = Number(fd.get('id')), en = String(fd.get('name_en') ?? '').trim(), te = String(fd.get('name_te') ?? '').trim();
  if (!en || !te) done('Both names are required.');
  await q('update categories set name_en=$1, name_te=$2 where id=$3', [en, te, id]);
  await audit(u.id, 'category.rename', String(id));
  done('Category renamed.');
}
export async function moveCategory(fd: FormData) {
  const u = await admin(); const id = Number(fd.get('id')); const up = fd.get('dir') === 'up';
  await q(`with t as (select id, sort_order from categories where id=$1),
    n as (select id, sort_order from categories where sort_order ${up ? '<' : '>'} (select sort_order from t) order by sort_order ${up ? 'desc' : 'asc'} limit 1)
    update categories c set sort_order = case when c.id = (select id from t) then (select sort_order from n) else (select sort_order from t) end
    where c.id in ((select id from t), (select id from n))`, [id]);
  await audit(u.id, 'category.move', String(id), { dir: up ? 'up' : 'down' });
  done('Order updated.');
}
