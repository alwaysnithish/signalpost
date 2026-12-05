import { q } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { addCategory, toggleCategory, renameCategory, moveCategory } from './actions';

const input = 'rounded border border-[var(--line)] px-2 py-1';
const btn = 'rounded border border-[var(--line)] px-3 py-1 text-sm hover:bg-[var(--soft)]';

export default async function Page({ searchParams }: { searchParams: { msg?: string } }) {
  await requireRole('admin');
  const cats = await q<{ id: number; slug: string; name_en: string; name_te: string; active: boolean }>('select id, slug, name_en, name_te, active from categories order by sort_order');
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Categories</h1>
      {searchParams.msg && <p role="status" className="mb-4 rounded bg-[var(--soft)] p-3">{searchParams.msg}</p>}
      <ul className="mb-8 space-y-3">
        {cats.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--line)] p-3">
            <form action={renameCategory} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="id" value={c.id} />
              <input name="name_en" defaultValue={c.name_en} aria-label={`English name for ${c.slug}`} className={input} required />
              <input name="name_te" defaultValue={c.name_te} lang="te" aria-label={`Telugu name for ${c.slug}`} className={input} required />
              <span className="text-sm text-[var(--muted)]">/{c.slug}</span>
              <button className={btn}>Save names</button>
            </form>
            <form action={moveCategory}><input type="hidden" name="id" value={c.id} /><button name="dir" value="up" className={btn}>Move up</button> <button name="dir" value="down" className={btn}>Move down</button></form>
            <form action={toggleCategory}><input type="hidden" name="id" value={c.id} /><button className={btn}>{c.active ? 'Disable' : 'Enable'}</button></form>
          </li>
        ))}
      </ul>
      <h2 className="mb-2 text-lg font-semibold">Add a category</h2>
      <form action={addCategory} className="flex flex-wrap gap-2">
        <input name="slug" placeholder="slug" aria-label="Slug" className={input} required />
        <input name="name_en" placeholder="English name" aria-label="English name" className={input} required />
        <input name="name_te" lang="te" placeholder="తెలుగు పేరు" aria-label="Telugu name" className={input} required />
        <button className="rounded bg-brand px-4 py-1 font-semibold text-[var(--bg)]">Add category</button>
      </form>
    </div>
  );
}
