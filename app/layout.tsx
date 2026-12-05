import Link from 'next/link';
import './globals.css';
import type { ReactNode } from 'react';
import { config } from '@/lib/config';
import { activeCategories } from '@/lib/articles';
import { LeftPanel, BottomNav, ThemeToggle } from '@/components/Nav';
import Consent from '@/components/Consent';
import DigestCountdown from '@/components/DigestCountdown';
import RightPanel from '@/components/RightPanel';
import Footer from '@/components/Footer';
import CategoryBar from '@/components/CategoryBar';
import { SidePanel, DrawerButton } from '@/components/SidePanel';
import Shortcuts from '@/components/Shortcuts';
import Reveal from '@/components/Reveal';
import { getUser } from '@/lib/auth';
import { q } from '@/lib/db';
export const dynamic = 'force-dynamic';
export const metadata = { ...(config.siteUrl ? { metadataBase: new URL(config.siteUrl) } : {}), title: { default: config.brand, template: `%s | ${config.brand}` } };

// Runs before paint: applies the saved (or device) theme, and marks that JavaScript is running.
const themeScript = `try{var t=localStorage.getItem('sp_theme');if(!t)t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t}catch(e){}document.documentElement.classList.add('js')`;

const Lang = () => (
  <nav aria-label="Language" className="flex items-center text-sm font-medium">
    <Link href="/" hrefLang="en" className="rounded px-2.5 py-1 text-[var(--t2)] hover:bg-[var(--soft)]">EN</Link>
    <Link href="/te" hrefLang="te" lang="te" className="rounded px-2.5 py-1 text-[var(--t2)] hover:bg-[var(--soft)]">తెలుగు</Link>
  </nav>
);

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [cats, u, dt] = await Promise.all([
    activeCategories().catch(() => []),
    getUser().catch(() => null),
    q<{ value: unknown }>("select value from settings where key = 'digest_time'").catch(() => []),
  ]);
  const unread = u ? (await q<{ n: number }>('select count(*)::int as n from notifications where user_id = $1::uuid and read_at is null', [u.id]).catch(() => [{ n: 0 }]))[0].n : 0;
  const digestTime = typeof dt[0]?.value === 'string' ? (dt[0].value as string) : '21:00';
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Inter for interface text, Newsreader for headlines and articles, Noto for Telugu. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Newsreader:opsz,wght@6..72,400;6..72,500;6..72,700;6..72,800&family=Noto+Sans+Telugu:wght@400;500;600;700&family=Noto+Serif+Telugu:wght@400;700&display=swap"
        />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <header className="sticky top-0 z-10 border-b border-[var(--line)] bg-[var(--card)]">
          <div className="mx-auto flex max-w-[1320px] items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-4">
            <DrawerButton side="left" label="Open menu"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg></DrawerButton>
            <Link href="/" className="flex items-center gap-2 text-[26px] font-extrabold leading-none tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="text-brand"><rect x="3" y="14" width="4" height="7" rx="1" fill="currentColor" /><rect x="10" y="9" width="4" height="12" rx="1" fill="currentColor" /><rect x="17" y="3" width="4" height="18" rx="1" fill="currentColor" /></svg>
              {config.brand}
            </Link>
            <form action="/search" role="search" className="mx-2 hidden max-w-sm flex-1 sm:block">
              <input name="q" type="search" placeholder="Search stories" aria-label="Search stories" className="w-full rounded-md border border-[var(--line)] px-3.5 py-1.5 text-sm" />
            </form>
            <div className="ml-auto flex items-center gap-1"><Link href="/search" aria-label="Search" className="grid h-10 w-10 place-items-center rounded-md hover:bg-[var(--soft)] sm:hidden"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg></Link><Lang /><ThemeToggle /><DrawerButton side="right" label="Open today panel"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12h4l2-6 4 12 2-6h6" /></svg></DrawerButton></div>
          </div>
        </header>
        <CategoryBar cats={cats} />
        <div className="mx-auto flex max-w-[1320px] items-start justify-center gap-5 px-3 sm:px-4">
          <SidePanel side="left">
            <LeftPanel unread={unread} roles={u?.roles ?? []} />
            <DigestCountdown time={digestTime} />
          </SidePanel>
          <main className="w-full max-w-[680px] space-y-4 py-5">{children}</main>
          <SidePanel side="right">
            <RightPanel userId={u?.id ?? null} cats={cats} />
          </SidePanel>
        </div>
        <div className="mx-auto max-w-[1320px] px-3 pb-28 lg:pb-10"><Footer /></div>
        <BottomNav />
        <Consent />
        <Reveal />
        <Shortcuts />
      </body>
    </html>
  );
}
