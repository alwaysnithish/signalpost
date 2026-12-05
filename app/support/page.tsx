import Link from 'next/link';
import { submitCase } from './actions';
export const metadata = { title: 'Help and requests' };
const inp = 'w-full rounded-md border border-[var(--line)] px-4 py-2';
export default function Page({ searchParams }: { searchParams: { error?: string } }) {
  return (
    <div className="space-y-3">
      <form action={submitCase} className="glass space-y-3 rounded-lg p-5">
        <h1 className="text-2xl font-extrabold">Help and requests</h1>
        <p className="text-sm text-[var(--muted)]">Ask a question, report a problem, or send a copyright or removal request. You get a case number to track progress.</p>
        {searchParams.error && <p role="alert" className="rounded-md bg-[var(--soft)] p-3 text-sm">{searchParams.error}</p>}
        <label className="block text-sm font-semibold">Request type<select name="kind" required className={inp}>
          <option value="help">Help</option><option value="copyright">Copyright</option><option value="privacy">Privacy</option><option value="legal">Legal removal</option><option value="other">Other</option></select></label>
        <label className="block text-sm font-semibold">Your email<input name="email" type="email" required className={inp} /></label>
        <label className="block text-sm font-semibold">Link to the story (optional)<input name="url" maxLength={500} placeholder="Paste the address of the page" className={inp} /></label>
        <label className="block text-sm font-semibold">Details<textarea name="details" required minLength={10} maxLength={4000} className={`${inp} min-h-[120px]`} /></label>
        <p className="text-sm text-[var(--muted)]">Evidence uploads are not available yet. Describe the evidence and we will contact you.</p>
        <button className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)]">Send request</button>
        <p className="text-sm"><Link href="/support/track" className="text-brand underline">Track an existing case</Link></p>
      </form>
    </div>
  );
}
