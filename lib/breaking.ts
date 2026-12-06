import { q } from './db';

export type Breaking = { id: number; text: string; href: string | null; created_at: string };
/** The newest alert that has not expired, or null. Never throws (the table may not exist before the migration is run). */
export const activeBreaking = () =>
  q<Breaking>('select id, text, href, created_at from breaking_news where expires_at > now() order by created_at desc limit 1')
    .then((r) => r[0] ?? null).catch(() => null);
