import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { saveName } from './actions';
import { logout } from '@/app/auth/actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Profile' };
export default async function Page({ searchParams }: { searchParams: { saved?: string } }) {
  const u = await getUser();
  if (!u) redirect('/login');
  const [stats, interests] = await Promise.all([
    q<{ saved: number; likes: number; comments: number }>(
      `select (select count(*)::int from saves where user_id = $1::uuid) as saved,
              (select count(*)::int from reactions where user_id = $1::uuid) as likes,
              (select count(*)::int from comments where user_id = $1::uuid) as comments`, [u.id]),
    q<{ name_en: string }>('select c.name_en from user_interests ui join categories c on c.id = ui.category_id where ui.user_id = $1::uuid order by c.sort_order', [u.id]),
  ]);
  const s = stats[0];
  return (
    <div className="space-y-3">
      <section className="glass rounded-lg p-6">
        <div className="flex items-center gap-4">
          <span aria-hidden="true" className="grid h-16 w-16 place-items-center rounded-full bg-[var(--bl)] text-xl font-extrabold text-[var(--bg)]">{(u.display_name ?? u.email).slice(0, 2).toUpperCase()}</span>
          <div className="min-w-0"><h1 className="truncate text-2xl font-extrabold">{u.display_name ?? u.email.split('@')[0]}</h1><p className="text-sm text-[var(--mu)]">{u.roles.join(' · ')}</p></div>
        </div>
        <dl className="mt-5 grid grid-cols-3 gap-3 text-center">
          <div className="rounded-md bg-[var(--soft)] p-3"><dt className="text-xs text-[var(--mu)]">Saved</dt><dd className="text-xl font-bold">{s?.saved ?? 0}</dd></div>
          <div className="rounded-md bg-[var(--soft)] p-3"><dt className="text-xs text-[var(--mu)]">Reactions</dt><dd className="text-xl font-bold">{s?.likes ?? 0}</dd></div>
          <div className="rounded-md bg-[var(--soft)] p-3"><dt className="text-xs text-[var(--mu)]">Comments</dt><dd className="text-xl font-bold">{s?.comments ?? 0}</dd></div>
        </dl>
      </section>
      <section className="glass rounded-lg p-5">
        <h2 className="gh !p-0 mb-2">Interests</h2>
        <p className="text-sm">{interests.length ? interests.map((i) => i.name_en).join(', ') : 'None chosen yet.'} <Link href="/me/interests" className="text-[var(--bl)] underline">Edit</Link></p>
      </section>
      <form action={saveName} className="glass space-y-3 rounded-lg p-5">
        <h2 className="gh !p-0">Display name</h2>
        {searchParams.saved && <p role="status" className="rounded-md bg-[var(--soft)] p-3 text-sm">Saved.</p>}
        <input name="name" maxLength={80} defaultValue={u.display_name ?? ''} aria-label="Display name" className="w-full rounded-md border border-[var(--line)] px-4 py-2" />
        <button className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)]">Save name</button>
      </form>
      <form action={logout}><button className="rounded-md border border-[var(--line)] px-5 py-2 font-semibold hover:bg-[var(--sf)]">Sign out</button></form>
      <p className="text-sm"><Link href="/account" className="text-[var(--bl)] underline">Account and security</Link> · <Link href="/notifications" className="text-[var(--bl)] underline">Notification settings</Link></p>
    </div>
  );
}
