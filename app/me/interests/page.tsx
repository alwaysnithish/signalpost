import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { saveInterests } from './actions';

export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: { saved?: string } }) {
  const u = await getUser();
  if (!u) redirect('/login');
  const cats = await q<{ id: number; name_en: string; name_te: string; picked: boolean }>(
    'select c.id, c.name_en, c.name_te, exists (select 1 from user_interests ui where ui.user_id = $1::uuid and ui.category_id = c.id) as picked from categories c where c.active order by c.sort_order', [u.id]);
  return (
    <form action={saveInterests} className="glass space-y-4 rounded-lg p-5">
      <h1 className="text-2xl font-extrabold">Your interests</h1>
      <p className="text-sm text-[var(--muted)]">Your For You feed shows these topics first. You can change them at any time.</p>
      {searchParams.saved && <p role="status" className="rounded-md bg-[var(--soft)] p-3 text-sm">Saved.</p>}
      <div className="grid gap-2 sm:grid-cols-2">
        {cats.map((c) => (
          <label key={c.id} className="flex items-center gap-3 rounded-md border border-[var(--line)] p-3">
            <input type="checkbox" name="cat" value={c.id} defaultChecked={c.picked} className="h-4 w-4" />
            <span>{c.name_en} <span lang="te" className="text-sm text-[var(--muted)]">{c.name_te}</span></span>
          </label>
        ))}
      </div>
      <button className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)]">Save interests</button>
    </form>
  );
}
