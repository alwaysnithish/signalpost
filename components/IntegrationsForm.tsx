'use client';
// @ts-ignore react-dom ships no types in this project
import { useFormState, useFormStatus } from 'react-dom';
import { useEffect } from 'react';
import { saveIntegrations, type SaveResult } from '@/app/admin/integrations/actions';
import { FIELDS, type Integrations } from '@/lib/integrationFields';

function Save() { const { pending } = useFormStatus(); return <button disabled={pending} className="rounded-lg bg-brand px-6 py-2.5 font-semibold text-[var(--bg)] disabled:opacity-60">{pending ? 'Saving…' : 'Save changes'}</button>; }

export default function IntegrationsForm({ saved, found }: { saved: Integrations; found: Record<string, boolean | null> }) {
  const [res, action] = useFormState<SaveResult | null, FormData>(saveIntegrations, null);
  useEffect(() => { if (res?.ok) fetch('/api/admin/integrations/refresh', { method: 'POST' }).catch(() => {}); }, [res]);
  const field = 'w-full rounded-lg border border-[var(--ln)] bg-[var(--cd)] px-3 py-2.5 font-mono text-sm';
  return (
    <form action={action} className="space-y-3">
      {FIELDS.map((f) => (
        <label key={f.key} className="fc block !p-4">
          <span className="flex items-center gap-2 font-bold">
            {f.label}
            {saved[f.key] && <span className="chip !text-[var(--ok)]">{found[f.key] === false ? 'Saved, not seen on the site yet' : 'Connected'}</span>}
          </span>
          <input name={f.key} defaultValue={saved[f.key] ?? ''} placeholder={f.hint} autoComplete="off" spellCheck={false} className={`${field} mt-2`} />
          <span className="mt-1 block text-sm text-[var(--mu)]">{f.help}</span>
        </label>
      ))}
      <label className="fc flex items-start gap-3 !p-4">
        <input type="checkbox" name="consent" value="1" defaultChecked={saved.consent !== false} className="mt-1 h-4 w-4" />
        <span><b>Wait for the reader&apos;s permission</b><span className="block text-sm text-[var(--mu)]">Analytics, Pixel and Clarity only load after a reader taps Accept on the cookie notice. Keep this on unless your lawyer says otherwise. Search Console and Bing tags are never affected.</span></span>
      </label>
      <div className="flex items-center gap-3"><Save />{res && <p role={res.ok ? 'status' : 'alert'} className={`text-sm ${res.ok ? 'text-[var(--ok)]' : 'text-[var(--er)]'}`}>{res.message}</p>}</div>
    </form>
  );
}
