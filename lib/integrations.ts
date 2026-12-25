import { unstable_cache, revalidateTag } from 'next/cache';
import { q } from './db';
import type { Integrations } from './integrationFields';
export * from './integrationFields';

export const getIntegrations = unstable_cache(async (): Promise<Integrations> => {
  const v = (await q<{ value: Integrations }>("select value from settings where key = 'integrations'").catch(() => []))[0]?.value;
  return { consent: true, ...(v ?? {}) };
}, ['integrations'], { revalidate: 300, tags: ['integrations'] });
export const refreshIntegrations = () => revalidateTag('integrations');
