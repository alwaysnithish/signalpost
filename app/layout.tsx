import './globals.css';
import type { ReactNode } from 'react';
import { config } from '@/lib/config';
import { activeCategories } from '@/lib/articles';
import { LeftPanel, BottomNav, ThemeToggle } from '@/components/Nav';
import Consent from '@/components/Consent';
import DigestCountdown from '@/components/DigestCountdown';
import RightPanel from '@/components/RightPanel';
import Footer from '@/components/Footer';
import Reveal from '@/components/Reveal';
import { getUser } from '@/lib/auth';
import { q } from '@/lib/db';
export const dynamic = 'force-dynamic';
export const metadata = { ...(config.siteUrl ? { metadataBase: new URL(config.siteUrl) } : {}), title: { default: config.brand, template: `%s | ${config.brand}` } };

// Runs before paint: applies the saved (or device) theme, and marks that JavaScript is running.
const themeScript = `try{var t=localStorage.getItem('sp_theme');if(!t)t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t}catch(e){}document.documentElement.classList.add('js')`;

const Lang = () => (
  <nav aria-label="Language" className="flex gap-1 text-sm">
    <a href="/" hrefLang="en" className="rounded-full px-3 py-1 hover:bg-[var(--soft)]">EN</a>
    <a href="/te" hrefLang="te" lang="te" className="rounded-full px-3 py-1 hover:bg-[var(--soft)]">తెలుగు</a>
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
        {/* The artifact's exact font request: same families, weights and optical sizes. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+Telugu:wght@400;600;800&family=Fraunces:opsz,wght@9..144,700;9..144,800&display=swap"
        />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <header className="glass sticky top-0 z-10 border-x-0 border-t-0">
          <div className="mx-auto flex max-w-[1320px] items-center gap-3 px-4 py-2">
            <a href="/" className="flex items-center gap-2 text-[22px] font-extrabold text-brand" style={{ fontFamily: 'Fraunces, serif' }}>
              <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="14" width="4" height="7" rx="2" fill="currentColor" /><rect x="10" y="9" width="4" height="12" rx="2" fill="currentColor" /><rect x="17" y="3" width="4" height="18" rx="2" fill="currentColor" /></svg>{config.brand}
            </a>
            <form action="/search" role="search" className="mx-2 max-w-sm flex-1">
              <input name="q" type="search" placeholder={`Search ${config.brand}`} aria-label="Search stories" className="w-full rounded-full border border-[var(--line)] px-4 py-2" />
            </form>
            <div className="ml-auto flex items-center gap-1"><Lang /><ThemeToggle /></div>
          </div>
        </header>
        <div className="mx-auto flex max-w-[1320px] items-start justify-center gap-5 px-3">
          <aside className="sticky top-[76px] hidden w-[250px] shrink-0 pt-3 lg:block">
            <LeftPanel unread={unread} roles={u?.roles ?? []} />
            <DigestCountdown time={digestTime} />
          </aside>
          <main className="w-full max-w-[640px] space-y-3 py-4">{children}</main>
          <aside className="sticky top-[76px] hidden max-h-[calc(100vh-90px)] w-80 shrink-0 overflow-y-auto pt-3 xl:block" style={{ scrollbarWidth: 'none' }}>
            <RightPanel userId={u?.id ?? null} cats={cats} />
          </aside>
        </div>
        <div className="mx-auto max-w-[1320px] px-3 pb-28 lg:pb-10"><Footer /></div>
        <BottomNav />
        <Consent />
        <Reveal />
      </body>
    </html>
  );
}
