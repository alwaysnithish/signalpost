import Link from 'next/link';
import { activeCategories } from '@/lib/articles';
import { config } from '@/lib/config';

// Social profile links appear only when the environment provides them.
const SOCIAL: [string, string][] = [['X', 'SOCIAL_X_URL'], ['Facebook', 'SOCIAL_FACEBOOK_URL'], ['Instagram', 'SOCIAL_INSTAGRAM_URL'], ['YouTube', 'SOCIAL_YOUTUBE_URL']];
const link = 'block py-1 text-[var(--t2)] hover:text-[var(--tx)] hover:underline underline-offset-4';
const head = 'gh !px-0 mb-1';

export default async function Footer() {
  const cats = await activeCategories().catch(() => []);
  const social = SOCIAL.filter(([, k]) => process.env[k]);
  return (
    <footer className="mt-10 border-t border-[var(--line)] pt-8 text-sm">
      <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        <nav aria-label="Sections"><h2 className={head}>Sections</h2>
          {cats.map((c) => <Link key={c.slug} href={`/categories/${c.slug}`} className={link}>{c.name_en} <span lang="te" className="text-[var(--mu)]">{c.name_te}</span></Link>)}
        </nav>
        <nav aria-label="Explore"><h2 className={head}>Explore</h2>
          <Link href="/" className={link}>Home</Link><Link href="/live" className={link}>Live</Link><Link href="/daily-digest" className={link}>Daily digest</Link>
          <Link href="/polls" className={link}>Polls</Link><Link href="/communities" className={link}>Communities</Link><Link href="/verify" className={link}>Verify a story</Link><Link href="/search" className={link}>Search</Link>
        </nav>
        <nav aria-label="About and help"><h2 className={head}>About</h2>
          <Link href="/about" className={link}>About {config.brand}</Link><Link href="/editorial-policy" className={link}>Editorial policy</Link>
          <Link href="/privacy" className={link}>Privacy</Link><Link href="/terms" className={link}>Terms</Link>
          <Link href="/contact" className={link}>Contact</Link><Link href="/support" className={link}>Help and requests</Link>
        </nav>
        {social.length > 0 && (
          <div><h2 className={head}>Follow</h2>
            {social.map(([n, k]) => <a key={n} href={process.env[k]} target="_blank" rel="noopener noreferrer" className={link}>{n}</a>)}
          </div>
        )}
      </div>
      <p className="mt-8 border-t border-[var(--line)] py-4 text-xs text-[var(--mu)]">© {new Date().getFullYear()} {config.brand}</p>
    </footer>
  );
}
