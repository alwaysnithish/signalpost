import { headers } from 'next/headers';
import { requireRole } from '@/lib/auth';
import { q } from '@/lib/db';
import { originOf } from '@/lib/site';
import IntegrationsForm from '@/components/IntegrationsForm';
import type { Integrations } from '@/lib/integrationFields';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Integrations' };

// Looks at the live home page to confirm each connection is really on it.
async function seen(origin: string, s: Integrations) {
  const out: Record<string, boolean | null> = {};
  let html = '';
  try { html = await (await fetch(origin + '/', { cache: 'no-store', signal: AbortSignal.timeout(4000) })).text(); } catch { return out; }
  if (s.google_verification) out.google_verification = html.includes(s.google_verification);
  if (s.bing_verification) out.bing_verification = html.includes(s.bing_verification);
  for (const k of ['ga4', 'gtm', 'meta_pixel', 'clarity'] as const) if (s[k]) out[k] = html.includes(`data-integration="${k}"`) || html.includes(s[k]!);
  return out;
}

export default async function Page() {
  await requireRole('admin');
  const saved = (await q<{ value: Integrations }>("select value from settings where key = 'integrations'").catch(() => []))[0]?.value ?? {};
  const origin = originOf(headers());
  const found = await seen(origin, saved);
  return (
    <div className="space-y-4">
      <h1 className="page-title !px-0">Integrations</h1>
      <p className="text-[var(--mu)]">Connect outside services here. Changes take effect on the live site straight away, with no code change and no redeploy. Clear a box and save to disconnect.</p>
      <IntegrationsForm saved={saved} found={found} />
      <section className="fc space-y-1 text-sm">
        <h2 className="font-bold">Addresses to give Search Console and Bing</h2>
        <p>Sitemap: <code>{origin}/sitemap.xml</code></p>
        <p>News sitemap: <code>{origin}/news-sitemap.xml</code></p>
        <p>Robots: <code>{origin}/robots.txt</code></p>
        <p className="text-[var(--mu)]">After saving, go back to Search Console and press Verify. Analytics data can take up to a day to appear.</p>
      </section>
    </div>
  );
}
