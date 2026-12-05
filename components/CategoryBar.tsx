'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

type Cat = { slug: string; name_en: string; name_te: string };

// Section links under the masthead. Shows Telugu names on the Telugu edition.
export default function CategoryBar({ cats }: { cats: Cat[] }) {
  const p = usePathname() ?? '/';
  const te = p === '/te' || p.startsWith('/te/');
  if (!cats.length) return null;
  return (
    <nav aria-label="Sections" className="border-b border-[var(--line)] bg-[var(--card)]">
      <ul className="mx-auto flex max-w-[1320px] gap-1 overflow-x-auto px-3 text-sm font-medium" style={{ scrollbarWidth: 'none' }}>
        {cats.map((c) => {
          const on = p === `/categories/${c.slug}`;
          return (
            <li key={c.slug} className="flex-none">
              <Link href={`/categories/${c.slug}`} lang={te ? 'te' : 'en'} aria-current={on ? 'page' : undefined}
                className={`block whitespace-nowrap border-b-2 px-3 py-2.5 ${on ? 'border-[var(--bl)] text-[var(--tx)]' : 'border-transparent text-[var(--t2)] hover:text-[var(--tx)]'}`}>
                {te ? c.name_te : c.name_en}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
