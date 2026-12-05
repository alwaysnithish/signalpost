import { requireRole } from '@/lib/auth';
import { q } from '@/lib/db';
import { decideCase } from './actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Support cases' };
const inp = 'rounded-md border border-[var(--line)] px-3 py-2';
export default async function Page() {
  await requireRole('admin');
  const rows = await q<{ id: string; case_ref: string; kind: string; contact_email: string; url: string | null; details: string; status: string; decision: string | null; created_at: string }>(
    'select id, case_ref, kind, contact_email, url, details, status, decision, created_at from support_requests order by created_at desc limit 100');
  const ev = await q<{ id: string; case_id: string; bytes: number }>('select id, case_id, bytes from support_evidence order by created_at');
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-extrabold">Support cases</h1>
      <p className="text-sm text-[var(--mu)]">Record a decision for every case. Removing a story is a legal action: the story stops being public, and its record and history are kept. Each evidence download is logged.</p>
      {rows.length === 0 && <p className="glass rounded-md p-4">No cases yet.</p>}
      {rows.map((r) => (
        <section key={r.id} className="glass space-y-2 rounded-lg p-4">
          <p className="flex flex-wrap items-center gap-2 text-sm"><b>{r.case_ref}</b><span className="chip">{r.kind}</span><span className="chip">{r.status}</span><span className="text-[var(--mu)]">{r.contact_email} · {new Date(r.created_at).toLocaleDateString('en-IN')}</span></p>
          {r.url && <p className="break-all text-sm">Link: {r.url}</p>}
          <p className="whitespace-pre-wrap text-[var(--t2)]">{r.details}</p>
          {ev.filter((e) => e.case_id === r.id).map((e) => (
            <p key={e.id} className="text-sm"><a className="text-[var(--bl)] underline" href={`/api/admin/evidence/${e.id}`}>Download evidence</a> <span className="text-[var(--mu)]">({Math.round(e.bytes / 1024)} KB)</span></p>
          ))}
          {r.decision && <p className="text-sm"><b>Decision:</b> {r.decision}</p>}
          <form action={decideCase} className="grid gap-2 sm:grid-cols-2">
            <input type="hidden" name="id" value={r.id} />
            <select name="status" defaultValue={r.status === 'received' ? 'under_review' : r.status} className={inp} aria-label="Status"><option value="under_review">Under review</option><option value="decided">Decided</option></select>
            <input name="story" placeholder="Story ID (e.g. 123), optional" aria-label="Story ID" className={inp} />
            <textarea name="decision" maxLength={1000} placeholder="Decision and reason" aria-label="Decision" className={`${inp} sm:col-span-2`} />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="remove" value="1" /> Also remove the story above</label>
            <button className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)] sm:justify-self-start">Save decision</button>
          </form>
        </section>
      ))}
    </div>
  );
}
