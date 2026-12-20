'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

type Cat = { slug: string; name_en: string; name_te: string };

// Section links under the masthead.
export default function CategoryBar({ cats }: { cats: Cat[] }) {
  const p = usePathname() ?? '/';
  if (!cats.length) return null;
  return (
    <nav aria-label="Sections" className="catbar">
      <ul className="catbar-list" style={{ scrollbarWidth: 'none' }}>
        <li className="flex-none">
          <Link href="/" aria-current={p === '/' ? 'page' : undefined} className="catbar-link">All</Link>
        </li>
        {cats.map((c) => {
          const on = p === `/categories/${c.slug}`;
          return (
            <li key={c.slug} className="flex-none">
              <Link href={`/categories/${c.slug}`} aria-current={on ? 'page' : undefined} className="catbar-link">{c.name_en}</Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
