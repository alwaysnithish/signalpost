import { activeCategories } from '@/lib/articles';
import { config } from '@/lib/config';
import ShareBar from './ShareBar';

// Social profile links appear only when the environment provides them.
const SOCIAL: [string, string][] = [['X', 'SOCIAL_X_URL'], ['Facebook', 'SOCIAL_FACEBOOK_URL'], ['Instagram', 'SOCIAL_INSTAGRAM_URL'], ['YouTube', 'SOCIAL_YOUTUBE_URL']];
const link = 'block py-0.5 text-[var(--t2)] hover:text-[var(--bl)]';
const head = 'gh !p-0 mb-2';

export default async function Footer() {
  const cats = await activeCategories().catch(() => []);
  const social = SOCIAL.filter(([, k]) => process.env[k]);
  return (
    <footer className="glass mt-8 rounded-3xl p-5 text-sm">
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <nav aria-label="Sections"><h2 className={head}>Sections</h2>
          {cats.map((c) => <a key={c.slug} href={`/categories/${c.slug}`} className={link}>{c.name_en} <span lang="te" className="text-[var(--mu)]">{c.name_te}</span></a>)}
        </nav>
        <nav aria-label="Explore"><h2 className={head}>Explore</h2>
          <a href="/" className={link}>Home</a><a href="/live" className={link}>Live</a><a href="/daily-digest" className={link}>Daily digest</a>
          <a href="/polls" className={link}>Polls</a><a href="/communities" className={link}>Communities</a><a href="/verify" className={link}>Verify a story</a><a href="/search" className={link}>Search</a>
        </nav>
        <nav aria-label="About and help"><h2 className={head}>About</h2>
          <a href="/about" className={link}>About {config.brand}</a><a href="/editorial-policy" className={link}>Editorial policy</a>
          <a href="/privacy" className={link}>Privacy</a><a href="/terms" className={link}>Terms</a>
          <a href="/contact" className={link}>Contact</a><a href="/support" className={link}>Help and requests</a>
        </nav>
        <div><h2 className={head}>Follow and share</h2>
          {social.length === 0 && <p className="text-[var(--mu)]">Social profiles are added by the site administrator.</p>}
          {social.map(([n, k]) => <a key={n} href={process.env[k]} target="_blank" rel="noopener noreferrer" className={link}>{n}</a>)}
          <p className="mb-2 mt-3 text-[var(--mu)]">Share {config.brand} with friends</p>
          <ShareBar title={config.brand} compact />
        </div>
      </div>
      <p className="mt-5 border-t border-[var(--line)] pt-3 text-[var(--mu)]">© {new Date().getFullYear()} {config.brand}</p>
    </footer>
  );
}
