import { q } from '@/lib/db';
import EvidenceUpload from '@/components/EvidenceUpload';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Track a case' };
const STEPS = ['received', 'under_review', 'decided'];
const LABEL: Record<string, string> = { received: 'Received', under_review: 'Under review', decided: 'Decision recorded' };
export default async function Page({ searchParams }: { searchParams: { case?: string; new?: string } }) {
  const ref = (searchParams.case ?? '').trim().toUpperCase();
  const c = /^SP-C-[0-9A-F]{8}$/.test(ref)
    ? (await q<{ case_ref: string; status: string; decision: string | null; created_at: string; decided_at: string | null }>(
        'select case_ref, status, decision, created_at, decided_at from support_requests where case_ref = $1', [ref]))[0]
    : null;
  return (
    <div className="glass rounded-3xl p-5 space-y-3">
      <h1 className="text-2xl font-extrabold">Track a case</h1>
      <form method="get" className="flex gap-2"><input name="case" defaultValue={ref} placeholder="SP-C-XXXXXXXX" aria-label="Case number" className="min-w-0 flex-1 rounded-full border border-[var(--line)] px-4 py-2" /><button className="rounded-full bg-brand px-5 font-semibold text-white">Check</button></form>
      {searchParams.new && c && <p role="status" className="rounded-2xl bg-[var(--soft)] p-3 text-sm">Request received. Keep this case number: {c.case_ref}</p>}
      {ref && !c && <p role="alert" className="rounded-2xl bg-[var(--soft)] p-3 text-sm">No case found with that number.</p>}
      {c && (
        <ol className="space-y-2">
          {STEPS.map((s) => {
            const reached = STEPS.indexOf(c.status) >= STEPS.indexOf(s);
            return <li key={s} className="flex items-center justify-between rounded-2xl border border-[var(--line)] p-3"><span>{LABEL[s]}</span><span className={reached ? 'chip' : 'text-sm text-[var(--muted)]'}>{reached ? 'Done' : 'Pending'}</span></li>;
          })}
          {c.decision && <li className="rounded-2xl p-3"><b>Decision:</b> {c.decision}</li>}
        </ol>
      )}
      {c && <EvidenceUpload caseRef={c.case_ref} />}
    </div>
  );
}
