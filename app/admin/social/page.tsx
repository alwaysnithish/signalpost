import { requireRole } from '@/lib/auth';
import { q } from '@/lib/db';
import { SOCIAL, type SocialLinks } from '@/lib/social';
import { SocialIcon } from '@/components/SocialIcons';
import { saveSocial } from './actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Social links' };
export default async function Page() {
  await requireRole('admin');
  const saved = (await q<{ value: SocialLinks }>("select value from settings where key = 'social_links'").catch(() => []))[0]?.value ?? {};
  return (
    <div className="space-y-4">
      <h1 className="text-[2rem]">Social links</h1>
      <p className="text-sm text-[var(--mu)]">These show as icons in the footer of every page. Leave a box empty to hide that icon. Only addresses on the platform's own website are accepted. Changes appear within a few minutes.</p>
      <form action={saveSocial} className="glass space-y-3 rounded-lg p-5">
        {SOCIAL.map((s) => (
          <label key={s.key} className="block text-sm font-semibold">
            <span className="mb-1 flex items-center gap-2"><SocialIcon k={s.key} size={18} />{s.label}</span>
            <input name={s.key} type="url" defaultValue={saved[s.key] ?? ''} placeholder={s.hint} className="w-full rounded-md border border-[var(--line)] px-4 py-2 font-normal" />
          </label>
        ))}
        <button className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)]">Save</button>
      </form>
    </div>
  );
}
