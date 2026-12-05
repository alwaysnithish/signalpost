import { headers } from 'next/headers';
import { requireRole } from '@/lib/auth';
import { originOf } from '@/lib/site';
import CopyButton from '@/components/CopyButton';
import { createShortLink } from './actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Short links' };
export default async function Page({ searchParams }: { searchParams: { code?: string; error?: string } }) {
  await requireRole('writer', 'editor', 'publisher', 'admin');
  const short = searchParams.code && /^[a-f0-9]{8,12}$/.test(searchParams.code) ? `${originOf(headers())}/s/${searchParams.code}` : null;
  return (
    <div className="space-y-3">
      <form action={createShortLink} className="glass space-y-3 rounded-3xl p-5">
        <h1 className="text-2xl font-extrabold">Short links</h1>
        <p className="text-sm text-[var(--muted)]">Make a short address for any published story. The link redirects to the story, and clicks are counted. A removed story's link returns "no longer available".</p>
        {searchParams.error && <p role="alert" className="rounded-2xl bg-[var(--soft)] p-3 text-sm">{searchParams.error}</p>}
        <div className="flex gap-2"><input name="id" required placeholder="SP-000123" aria-label="Story ID" className="min-w-0 flex-1 rounded-full border border-[var(--line)] px-4 py-2" /><button className="rounded-full bg-brand px-5 font-semibold text-white">Create</button></div>
      </form>
      {short && (
        <div className="glass flex flex-wrap items-center justify-between gap-2 rounded-3xl p-4" role="status">
          <code className="break-all">{short}</code><CopyButton text={short} />
        </div>
      )}
    </div>
  );
}
