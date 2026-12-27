import Link from 'next/link';
// Locally bundled fonts: no external Google Fonts request.
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/noto-sans-telugu/wght.css';
import './globals.css';
import type { ReactNode } from 'react';

import { config } from '@/lib/config';
import { activeCategories } from '@/lib/articles';
import { activeBreaking } from '@/lib/breaking';
import { getSocial } from '@/lib/social';
import type { Metadata } from 'next';
import { twitterSite } from '@/lib/shareMeta';
import { getIntegrations } from '@/lib/integrations';
import Analytics from '@/components/Analytics';
import { LeftPanel, BottomNav, ThemeToggle } from '@/components/Nav';
import Consent from '@/components/Consent';
import DigestCountdown from '@/components/DigestCountdown';
import RightPanel from '@/components/RightPanel';
import Footer from '@/components/Footer';
import CategoryBar from '@/components/CategoryBar';
import Wordmark from '@/components/Wordmark';
import LogoMark from '@/components/LogoMark';
import ScrollHeader from '@/components/ScrollHeader';
import BackToTop from '@/components/BackToTop';
import RouteProgress from '@/components/RouteProgress';
import { SidePanel, DrawerButton } from '@/components/SidePanel';
import Shortcuts from '@/components/Shortcuts';
import BreakingBar from '@/components/BreakingBar';
import PwaRegister from '@/components/PwaRegister';
import Reveal from '@/components/Reveal';

import { getUser } from '@/lib/auth';
import { q } from '@/lib/db';

export const dynamic = 'force-dynamic';
// Pages render per request, but the short-lived feed cache (lib/feedCache.ts) must still work, so allow the data cache explicitly.
export const fetchCache = 'default-cache';

export const viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f1f5fb' },
    { media: '(prefers-color-scheme: dark)', color: '#070f1c' },
  ],
};

const DESCRIPTION = 'Posts, videos and live moments from Telangana and beyond.';
export async function generateMetadata(): Promise<Metadata> {
  const site = await twitterSite();
  const image = { url: '/og-default.png', width: 1200, height: 630, alt: config.brand, type: 'image/png' };
  return {
    ...(config.siteUrl ? { metadataBase: new URL(config.siteUrl) } : {}),
    title: { default: config.brand, template: `%s | ${config.brand}` },
    description: DESCRIPTION,
    applicationName: config.brand,
    // Pages that set their own title or picture override these; every other page still gets a full preview on WhatsApp, Facebook, X, Telegram, LinkedIn.
    openGraph: { type: 'website', siteName: config.brand, locale: 'en_IN', description: DESCRIPTION, images: [image] },
    twitter: { card: 'summary_large_image', ...(site ? { site } : {}), images: [image.url] },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-video-preview': -1, 'max-snippet': -1 } },
    // Lets feed readers and browsers find the RSS feeds.
    alternates: { types: { 'application/rss+xml': [{ url: '/feed.xml', title: config.brand }] } },
  };
}

// Apply saved/device theme before page paint.
const themeScript = `
try {
  var t = localStorage.getItem('sp_theme');
  if (!t) {
    t = matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }
  document.documentElement.dataset.theme = t;
} catch(e) {}
document.documentElement.classList.add('js');
`;

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [cats, u, dt, breaking, social, integ] = await Promise.all([
    activeCategories().catch(() => []),
    getUser().catch(() => null),
    q<{ value: unknown }>("select value from settings where key = 'digest_time'").catch(() => []),
    activeBreaking(),
    getSocial().catch(() => ({})),
    getIntegrations().catch(() => ({ consent: true } as Awaited<ReturnType<typeof getIntegrations>>)),
  ]);

  const unread = u
    ? (await q<{ n: number }>('select count(*)::int as n from notifications where user_id = $1::uuid and read_at is null', [u.id]).catch(() => [{ n: 0 }]))[0].n
    : 0;

  const digestTime = typeof dt[0]?.value === 'string' ? (dt[0].value as string) : '21:00';

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Theme initialization */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* Site verification tags, set by an admin under Admin > Integrations */}
        {integ.google_verification && <meta name="google-site-verification" content={integ.google_verification} />}
        {integ.bing_verification && <meta name="msvalidate.01" content={integ.bing_verification} />}
      </head>

      <body>
        <a href="#main" className="skip-link">Skip to content</a>

        {/* Breaking news banner */}
        <BreakingBar initial={breaking} />

        {/* Header: one line on every screen size */}
        <ScrollHeader>
          <div className="flex h-full items-center gap-2 px-3 sm:gap-3 sm:px-4 lg:px-6">
            <DrawerButton side="left" label="Open menu">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
            </DrawerButton>

            {/* Brand */}
            <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label={`${config.brand} home`}>
              <LogoMark size={34} />
              <Wordmark className="text-[22px] leading-none sm:text-[27px]" />
            </Link>

            {/* Desktop search */}
            <form action="/search" role="search" className="relative mx-auto hidden w-full max-w-xl flex-1 sm:block">
              <svg className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--mu)]" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
              <input name="q" type="search" placeholder="Search stories" aria-label="Search stories" className="w-full rounded-full border border-transparent bg-[var(--soft)] py-2 pl-10 pr-4 text-[15px] focus:border-[var(--line)] focus:bg-[var(--card)]" />
            </form>

            {/* Header actions (search lives in the bottom bar on phones) */}
            <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:ml-0 sm:gap-1">
              <DrawerButton side="right" label="Open today panel" className="max-sm:!hidden">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12h4l2-6 4 12 2-6h6" /></svg>
              </DrawerButton>
              <ThemeToggle />
            </div>
          </div>
        </ScrollHeader>

        {/* Category navigation */}
        <CategoryBar cats={cats} />

        {/* Main layout: solid side rails, centre column */}
        <div className="shell">
          <SidePanel side="left">
            <LeftPanel unread={unread} roles={u?.roles ?? []} />
            <DigestCountdown time={digestTime} />
          </SidePanel>

          <main id="main" tabIndex={-1} className="main-col outline-none">
            <div className="page space-y-4">{children}</div>
          </main>

          <SidePanel side="right">
            <RightPanel userId={u?.id ?? null} cats={cats} />
          </SidePanel>
        </div>

        {/* Footer */}
        <div className="pb-[4.5rem] lg:pb-0">
          <Footer cats={cats} social={social} isAdmin={!!u?.roles.includes('admin')} />
        </div>

        {/* Mobile navigation */}
        <BottomNav />
        <BackToTop />
        <RouteProgress />

        {/* Other components */}
        <Consent />
        <Reveal />
        <Shortcuts />

        {/* PWA service worker registration */}
        <PwaRegister />
        <Analytics cfg={{ ga4: integ.ga4, gtm: integ.gtm, meta_pixel: integ.meta_pixel, clarity: integ.clarity, consent: integ.consent }} />
      </body>
    </html>
  );
}
