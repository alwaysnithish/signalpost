'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

// English / Telugu. On wide screens both are shown with the current one marked; on phones only the other language is shown, to save room.
export default function LangSwitch() {
  const p = usePathname() ?? '/';
  const te = p === '/te' || p.startsWith('/te/');
  const base = 'rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors';
  return (
    <nav aria-label="Language" className="flex items-center">
      <Link href="/" hrefLang="en" aria-current={!te ? 'true' : undefined} className={`${base} ${!te ? 'bg-[var(--soft)] font-semibold max-sm:hidden' : 'text-[var(--t2)] hover:bg-[var(--soft)]'}`}>EN</Link>
      <Link href="/te" hrefLang="te" lang="te" aria-current={te ? 'true' : undefined} className={`${base} ${te ? 'bg-[var(--soft)] font-semibold max-sm:hidden' : 'text-[var(--t2)] hover:bg-[var(--soft)]'}`}>తెలుగు</Link>
    </nav>
  );
}
