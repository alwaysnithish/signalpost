import Link from 'next/link';
import { config } from '@/lib/config';
import LogoMark from './LogoMark';
import Wordmark from './Wordmark';
import { SocialIcon } from './SocialIcons';
import { SOCIAL, type SocialLinks } from '@/lib/social';

type Cat = { slug: string; name_en: string; name_te: string };
const col = 'space-y-1.5 text-[15px]';
const h = 'mb-3 text-[11px] font-semibold uppercase tracking-[.14em] text-[var(--mu)]';
const a = 'block py-0.5 text-[var(--t2)] hover:text-[var(--tx)] hover:underline underline-offset-4';

// Deliberately does not repeat the main menu (Home, Live, Polls...): those are in the left menu on desktop and the bottom bar on phones.
export default function Footer({ cats, social, isAdmin = false }: { cats: Cat[]; social: SocialLinks; isAdmin?: boolean }) {
  const profiles = SOCIAL.filter((s) => social[s.key]);
  return (
    <footer className="site-footer">
      <div className="mx-auto max-w-[1920px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="sm:col-span-2 lg:col-span-1">
            <Link href="/" className="inline-flex items-center gap-2.5" aria-label={`${config.brand} home`}>
              <LogoMark size={40} />
              <Wordmark className="text-[26px]" />
            </Link>
            <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-[var(--t2)]">Fast, checked news from Telangana and beyond, in English and Telugu.</p>
            <div className="mt-4 flex flex-wrap gap-2" aria-label="Follow us">
              {profiles.map((s) => (
                <a key={s.key} href={social[s.key]} target="_blank" rel="noopener noreferrer me" aria-label={`${config.brand} on ${s.label}`} title={s.label} className="social-btn"><SocialIcon k={s.key} /></a>
              ))}
              <a href="/feed.xml" aria-label="RSS feed" title="RSS feed" className="social-btn"><SocialIcon k="rss" /></a>
            </div>
            {isAdmin && profiles.length === 0 && <p className="mt-3 text-sm"><Link href="/admin/social" className="font-semibold underline underline-offset-4">Add your social links</Link> <span className="text-[var(--mu)]">(only admins see this)</span></p>}
          </div>
          <nav aria-label="Sections" className={col}>
            <h2 className={h}>Sections</h2>
            {cats.slice(0, 8).map((c) => <Link key={c.slug} href={`/categories/${c.slug}`} className={a}>{c.name_en}</Link>)}
            <Link href="/topics" className={`${a} !text-[var(--tx)] font-medium`}>All topics ›</Link>
          </nav>
          <nav aria-label="Company" className={col}>
            <h2 className={h}>{config.brand}</h2>
            <Link href="/about" className={a}>About us</Link>
            <Link href="/editorial-policy" className={a}>Editorial policy</Link>
            <Link href="/verify" className={a}>Verify a story</Link>
            <Link href="/contact" className={a}>Contact</Link>
            <Link href="/support" className={a}>Help and requests</Link>
          </nav>
          <nav aria-label="Legal and feeds" className={col}>
            <h2 className={h}>More</h2>
            <Link href="/privacy" className={a}>Privacy</Link>
            <Link href="/terms" className={a}>Terms</Link>
            <a href="/feed.xml" className={a}>RSS (English)</a>
            <a href="/te/feed.xml" className={a} lang="te">RSS (తెలుగు)</a>
          </nav>
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-5 text-sm text-[var(--mu)]">
          <p>© {new Date().getFullYear()} {config.brand}. All rights reserved.</p>
          <p>Made in India</p>
        </div>
      </div>
    </footer>
  );
}
