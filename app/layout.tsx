import Link from 'next/link';
// Locally bundled fonts: no external Google Fonts request.
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/noto-sans-telugu/wght.css';
import '@fontsource-variable/noto-serif-telugu/wght.css';
import './globals.css';
import type { ReactNode } from 'react';

import { config } from '@/lib/config';
import { activeCategories } from '@/lib/articles';
import { activeBreaking } from '@/lib/breaking';

import { LeftPanel, BottomNav, ThemeToggle } from '@/components/Nav';
import Consent from '@/components/Consent';
import DigestCountdown from '@/components/DigestCountdown';
import RightPanel from '@/components/RightPanel';
import Footer from '@/components/Footer';
import CategoryBar from '@/components/CategoryBar';
import Wordmark from '@/components/Wordmark';
import { SidePanel, DrawerButton } from '@/components/SidePanel';
import Shortcuts from '@/components/Shortcuts';
import BreakingBar from '@/components/BreakingBar';
import PwaRegister from '@/components/PwaRegister';
import Reveal from '@/components/Reveal';

import { getUser } from '@/lib/auth';
import { q } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const fetchCache = 'default-cache';

export const viewport = {
  themeColor: [
    {
      media: '(prefers-color-scheme: light)',
      color: '#ffffff',
    },
    {
      media: '(prefers-color-scheme: dark)',
      color: '#16181d',
    },
  ],
};

export const metadata = {
  ...(config.siteUrl
    ? { metadataBase: new URL(config.siteUrl) }
    : {}),
  title: {
    default: config.brand,
    template: `%s | ${config.brand}`,
  },
};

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

const Lang = () => (
  <nav
    aria-label="Language"
    className="flex items-center text-sm font-medium"
  >
    <Link
      href="/"
      hrefLang="en"
      className="rounded px-2.5 py-1 text-[var(--t2)] hover:bg-[var(--soft)]"
    >
      EN
    </Link>

    <Link
      href="/te"
      hrefLang="te"
      lang="te"
      className="rounded px-2.5 py-1 text-[var(--t2)] hover:bg-[var(--soft)]"
    >
      తెలుగు
    </Link>
  </nav>
);

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [cats, u, dt, breaking] = await Promise.all([
    activeCategories().catch(() => []),
    getUser().catch(() => null),

    q<{ value: unknown }>(
      "select value from settings where key = 'digest_time'"
    ).catch(() => []),

    activeBreaking(),
  ]);

  const unread = u
    ? (
        await q<{ n: number }>(
          'select count(*)::int as n from notifications where user_id = $1::uuid and read_at is null',
          [u.id]
        ).catch(() => [{ n: 0 }])
      )[0].n
    : 0;

  const digestTime =
    typeof dt[0]?.value === 'string'
      ? (dt[0].value as string)
      : '21:00';

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="alternate" type="application/rss+xml" title="RawSignal English" href="/feed.xml" />
        <link rel="alternate" type="application/rss+xml" title="RawSignal Telugu" href="/te/feed.xml" />
        {/* Theme initialization */}
        <script
          dangerouslySetInnerHTML={{
            __html: themeScript,
          }}
        />
      </head>

      <body>
        <a href="#main" className="skip-link">Skip to content</a>
        {/* Breaking news banner */}
        <BreakingBar initial={breaking} />

        {/* Header */}
        <header className="sticky top-0 z-10 border-b border-[var(--line)] bg-[var(--card)]">
          <div className="mx-auto flex max-w-[1320px] items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-4">

            <DrawerButton side="left" label="Open menu">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </DrawerButton>

            {/* Brand */}
            <Link
              href="/"
              className="flex items-center gap-2 text-[26px] font-extrabold leading-none tracking-tight"
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="text-brand"
              >
                <rect
                  x="3"
                  y="14"
                  width="4"
                  height="7"
                  rx="1"
                  fill="currentColor"
                />
                <rect
                  x="10"
                  y="9"
                  width="4"
                  height="12"
                  rx="1"
                  fill="currentColor"
                />
                <rect
                  x="17"
                  y="3"
                  width="4"
                  height="18"
                  rx="1"
                  fill="currentColor"
                />
              </svg>

              <Wordmark />
            </Link>

            {/* Desktop search */}
            <form
              action="/search"
              role="search"
              className="mx-2 hidden max-w-sm flex-1 sm:block"
            >
              <input
                name="q"
                type="search"
                placeholder="Search stories"
                aria-label="Search stories"
                className="w-full rounded-md border border-[var(--line)] px-3.5 py-1.5 text-sm"
              />
            </form>

            {/* Header actions */}
            <div className="ml-auto flex items-center gap-1">

              {/* Mobile search */}
              <Link
                href="/search"
                aria-label="Search"
                className="grid h-10 w-10 place-items-center rounded-md hover:bg-[var(--soft)] sm:hidden"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="M21 21l-4.3-4.3" />
                </svg>
              </Link>

              <Lang />

              <ThemeToggle />

              <DrawerButton
                side="right"
                label="Open today panel"
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 12h4l2-6 4 12 2-6h6" />
                </svg>
              </DrawerButton>

            </div>
          </div>
        </header>

        {/* Category navigation */}
        <CategoryBar cats={cats} />

        {/* Main layout */}
        <div className="mx-auto flex max-w-[1320px] items-start justify-center gap-5 px-3 sm:px-4">

          {/* Left sidebar */}
          <SidePanel side="left">
            <LeftPanel
              unread={unread}
              roles={u?.roles ?? []}
            />

            <DigestCountdown time={digestTime} />
          </SidePanel>

          {/* Main content */}
          <main id="main" tabIndex={-1} className="w-full max-w-[680px] space-y-4 py-5 outline-none">
            {children}
          </main>

          {/* Right sidebar */}
          <SidePanel side="right">
            <RightPanel
              userId={u?.id ?? null}
              cats={cats}
            />
          </SidePanel>

        </div>

        {/* Footer */}
        <div className="mx-auto max-w-[1320px] px-3 pb-28 lg:pb-10">
          <Footer />
        </div>

        {/* Mobile navigation */}
        <BottomNav />

        {/* Other components */}
        <Consent />
        <Reveal />
        <Shortcuts />

        {/* PWA service worker registration */}
        <PwaRegister />

      </body>
    </html>
  );
}
