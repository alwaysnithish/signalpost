import { notFound } from 'next/navigation';
import Link from 'next/link';
import { q } from '@/lib/db';
import PollList from '@/components/PollList';
import ShareBar from '@/components/ShareBar';
import { shortCode } from '@/lib/shortcode';

export const dynamic = 'force-dynamic';
// A poll's permanent address: /polls/<number>. The same poll is also reachable at its short link /s/P....
export async function generateMetadata({ params }: { params: { id: string } }) {
  const p = /^\d+$/.test(params.id) ? (await q<{ question: string }>('select question from polls where public_id = $1::bigint', [params.id]).catch(() => []))[0] : null;
  return p ? { title: p.question, openGraph: { title: p.question, type: 'website' as const }, twitter: { card: 'summary_large_image' as const, title: p.question } } : {};
}
export default async function Page({ params }: { params: { id: string } }) {
  if (!/^\d{1,12}$/.test(params.id)) notFound();
  const p = (await q<{ question: string }>('select question from polls where public_id = $1::bigint', [params.id]))[0];
  if (!p) notFound();
  return (
    <div className="space-y-3">
      <Link href="/polls" className="text-sm text-[var(--mu)] hover:underline">‹ All polls</Link>
      <PollList only={params.id} />
      <ShareBar title={p.question} code={shortCode('P', params.id)} />
    </div>
  );
}
