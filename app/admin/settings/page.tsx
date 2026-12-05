import { requireRole } from '@/lib/auth';
import { q } from '@/lib/db';
import { saveSettings } from './actions';

export const metadata = { title: 'Settings' };
const inp = 'w-full rounded-md border border-[var(--line)] px-4 py-2';
export default async function Page({ searchParams }: { searchParams: { msg?: string } }) {
  await requireRole('admin');
  const rows = await q<{ key: string; value: unknown }>("select key, value from settings where key in ('digest_time','timezone','digest_per_category')");
  const v = (k: string, d: string | number) => String(rows.find((r) => r.key === k)?.value ?? d);
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-extrabold">Settings</h1>
      {searchParams.msg && <p role="status" className="glass rounded-md p-3">{searchParams.msg}</p>}
      <form action={saveSettings} className="glass space-y-3 rounded-lg p-4">
        <h2 className="gh">Daily digest</h2>
        <label className="block text-sm font-semibold">Build time (24-hour)<input name="time" defaultValue={v('digest_time', '21:00')} pattern="([01][0-9]|2[0-3]):[0-5][0-9]" className={inp} /></label>
        <label className="block text-sm font-semibold">Time zone (IANA name)<input name="tz" defaultValue={v('timezone', 'Asia/Kolkata')} className={inp} /></label>
        <label className="block text-sm font-semibold">Stories per category<input name="per" type="number" min={1} max={50} defaultValue={v('digest_per_category', 5)} className={inp} /></label>
        <button className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)]">Save</button>
      </form>
    </div>
  );
}
