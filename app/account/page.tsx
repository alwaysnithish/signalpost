import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { logout } from '@/app/auth/actions';
import { resendVerification } from '@/app/account/actions';

export const dynamic = 'force-dynamic';
export default async function Account({ searchParams }: { searchParams: { error?: string } }) {
  const u = await getUser();
  if (!u) redirect('/login');
  const has = (...r: string[]) => u.roles.some((x) => r.includes(x));
  const link = 'text-brand underline';
  return (
    <div className="space-y-3">
      <div className="glass rounded-3xl p-6">
        <h1 className="text-2xl font-extrabold">{u.display_name ?? u.email}</h1>
        <p className="text-sm text-[var(--muted)]">{u.email} · Roles: {u.roles.join(', ')}</p>
        {!u.verified && <form action={resendVerification} className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl bg-[var(--soft)] p-3 text-sm"><span>Please confirm your email. The link expires after three days.</span><button className="rounded-full border border-[var(--line)] px-3 py-1 font-semibold hover:bg-[var(--sf)]">Send a new link</button></form>}
        {searchParams.error && <p role="alert" className="mt-3 rounded-2xl bg-[var(--soft)] p-3 text-sm">{searchParams.error}</p>}
        <form action={logout} className="mt-4"><button className="rounded-full border border-[var(--line)] px-4 py-2 hover:bg-[var(--soft)]">Sign out</button></form>
      </div>
      <nav className="glass rounded-3xl p-5 text-sm leading-8">
        <p><a className={link} href="/notifications">Notifications and preferences</a> · <a className={link} href="/me/interests">Your interests</a> · <a className={link} href="/communities">Communities</a> · <a className={link} href="/support">Help and requests</a></p>
        {has('writer', 'editor', 'publisher', 'admin') && <p><a className={link} href="/studio">Studio</a> · <a className={link} href="/studio/new">New article</a> · <a className={link} href="/studio/live">Live desk</a> · <a className={link} href="/studio/media">Media library</a> · <a className={link} href="/short-links">Short links</a></p>}
        {has('admin') && <p><a className={link} href="/admin/categories">Categories</a> · <a className={link} href="/admin/moderation">Moderation</a> · <a className={link} href="/admin/polls">Polls</a> · <a className={link} href="/admin/digest">Digest</a> · <a className={link} href="/admin/settings">Settings</a> · <a className={link} href="/admin/support">Support cases</a> · <a className={link} href="/admin/analytics">Analytics</a> · <a className={link} href="/admin/watermark">Watermark</a></p>}
      </nav>
    </div>
  );
}
