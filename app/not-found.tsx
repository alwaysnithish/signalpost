import Link from 'next/link';
import LogoMark from '@/components/LogoMark';

export const metadata = { title: 'Page not found', robots: { index: false } };
export default function NotFound() {
  return (
    <div className="glass mx-auto max-w-xl space-y-4 rounded-2xl p-8 text-center">
      <LogoMark size={56} className="mx-auto" />
      <p className="tp">404</p>
      <h1 className="text-[2rem]">We could not find that page</h1>
      <p className="text-[var(--t2)]">The story may have moved or been removed. Try searching, or head back to the latest news.</p>
      <form action="/search" role="search" className="mx-auto flex max-w-sm gap-2">
        <input name="q" type="search" placeholder="Search stories" aria-label="Search stories" className="min-w-0 flex-1 rounded-full border border-[var(--line)] px-4 py-2" />
        <button className="rounded-full bg-brand px-5 py-2 font-semibold text-[var(--bg)]">Search</button>
      </form>
      <p className="flex justify-center gap-4 text-sm font-semibold"><Link href="/" className="underline underline-offset-4">Home</Link><Link href="/te" lang="te" className="underline underline-offset-4">తెలుగు</Link><Link href="/videos" className="underline underline-offset-4">Videos</Link></p>
    </div>
  );
}
