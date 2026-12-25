import Link from 'next/link';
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
      <div className="glass rounded-lg p-6">
        <h1 className="text-2xl font-extrabold">{u.display_name ?? u.email}</h1>
        <p className="text-sm text-[var(--muted)]">{u.email} · Roles: {u.roles.join(', ')}</p>
        {!u.verified && <form action={resendVerification} className="mt-3 flex flex-wrap items-center gap-3 rounded-md bg-[var(--soft)] p-3 text-sm"><span>Please confirm your email. The link expires after three days.</span><button className="rounded-md border border-[var(--line)] px-3 py-1 font-semibold hover:bg-[var(--sf)]">Send a new link</button></form>}
        {searchParams.error && <p role="alert" className="mt-3 rounded-md bg-[var(--soft)] p-3 text-sm">{searchParams.error}</p>}
        <form action={logout} className="mt-4"><button className="rounded-md border border-[var(--line)] px-4 py-2 hover:bg-[var(--soft)]">Sign out</button></form>
      </div>
      <nav className="glass rounded-lg p-5 text-sm leading-8">
        <p><Link className={link} href="/notifications">Notifications and preferences</Link> · <Link className={link} href="/me/interests">Your interests</Link> · <Link className={link} href="/support">Help and requests</Link></p>
        {has('writer', 'editor', 'publisher', 'admin') && <p><Link className={link} href="/studio">Studio</Link> · <Link className={link} href="/studio/new">New article</Link> · <Link className={link} href="/studio/live">Live desk</Link> · <Link className={link} href="/studio/breaking">Breaking alerts</Link> · <Link className={link} href="/studio/media">Media library</Link> · <Link className={link} href="/short-links">Short links</Link></p>}
        {has('admin') && <p><Link className={link} href="/admin/categories">Categories</Link> · <Link className={link} href="/admin/social">Social links</Link> · <Link className={link} href="/admin/moderation">Moderation</Link> · <Link className={link} href="/admin/polls">Polls</Link> · <Link className={link} href="/admin/digest">Digest</Link> · <Link className={link} href="/admin/settings">Settings</Link> · <Link className={link} href="/admin/support">Support cases</Link> · <Link className={link} href="/admin/analytics">Analytics</Link> · <Link className={link} href="/admin/watermark">Watermark</Link> · <Link className={link} href="/admin/integrations">Integrations</Link></p>}
      </nav>
    </div>
  );
}
