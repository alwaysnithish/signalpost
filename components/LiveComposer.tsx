'use client';
import { useRef, useState } from 'react';
import { uploadMedia } from '@/lib/clientUpload';
import { addUpdate } from '@/app/studio/live/actions';

// Post a live update: text, a type (normal, key moment, breaking) and an optional picture.
export default function LiveComposer({ eventId }: { eventId: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [name, setName] = useState('');
  const form = useRef<HTMLFormElement>(null);
  const file = useRef<File | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true); setErr('');
    if (file.current) {
      const r = await uploadMedia(file.current, { alt: 'Live update picture' });
      if (!r.ok) { setBusy(false); setErr(r.error); return; }
      fd.set('media_id', r.id);
    }
    await addUpdate(fd);
    form.current?.reset(); file.current = null; setName(''); setBusy(false);
  }
  const field = 'w-full rounded-lg border border-[var(--ln)] bg-[var(--cd)] px-3 py-2';
  return (
    <form ref={form} onSubmit={submit} className="space-y-2">
      <input type="hidden" name="id" value={eventId} />
      <textarea name="body" required maxLength={1000} rows={3} placeholder="What is happening?" aria-label="Update" className={field} />
      <div className="flex flex-wrap items-center gap-2">
        <select name="kind" aria-label="Type of update" className={`${field} !w-auto`}>
          <option value="update">Update</option><option value="key">Key moment</option><option value="breaking">Breaking</option>
        </select>
        <label className="cursor-pointer rounded-lg border border-[var(--ln)] px-3 py-2 text-sm font-semibold hover:bg-[var(--sf)]">
          {name ? `Picture: ${name.slice(0, 18)}` : 'Add picture'}
          <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { file.current = e.target.files?.[0] ?? null; setName(file.current?.name ?? ''); }} />
        </label>
        <button disabled={busy} className="ml-auto rounded-lg bg-brand px-5 py-2 font-semibold text-[var(--bg)] disabled:opacity-60">{busy ? 'Posting…' : 'Post update'}</button>
      </div>
      {err && <p role="alert" className="text-sm text-[var(--er)]">{err}</p>}
    </form>
  );
}
