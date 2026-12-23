import { brandText } from '@/lib/brand';
import { requireRole } from '@/lib/auth';
import { q } from '@/lib/db';
import { saveWatermark } from './actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Watermark' };
export default async function Page() {
  await requireRole('admin');
  const s = await q<{ key: string; value: unknown }>("select key, value from settings where key in ('watermark_enabled','watermark_text')");
  const on = s.find((x) => x.key === 'watermark_enabled')?.value !== false;
  const text = brandText(s.find((x) => x.key === 'watermark_text')?.value);
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-extrabold">Image watermark</h1>
      <p className="text-sm text-[var(--mu)]">The watermark is added only to the public copies made when an image is uploaded. Originals are never changed. A change applies to images uploaded after you save it.</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/admin/watermark/preview" alt="Preview of the watermark" className="w-full max-w-md rounded-md" />
      <form action={saveWatermark} className="glass space-y-3 rounded-lg p-5">
        <label className="flex items-center gap-3"><input type="checkbox" name="enabled" value="1" defaultChecked={on} className="h-4 w-4" />Add a watermark to new images</label>
        <label className="block text-sm font-semibold">Watermark text (up to 40 characters)<input name="text" maxLength={40} defaultValue={text} className="mt-1 w-full rounded-md border border-[var(--line)] px-4 py-2" /></label>
        <button className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)]">Save</button>
      </form>
    </div>
  );
}
