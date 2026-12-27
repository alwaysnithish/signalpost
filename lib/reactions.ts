import { cookies } from 'next/headers';
import { q } from './db';

export const KINDS = ['like', 'love', 'insightful', 'support', 'sad', 'angry'] as const;
export const VID = 'rs_vid';
export type ReactionState = { counts: Record<string, number>; mine: string | null; saved: boolean; signedIn: boolean };

/** The visitor id kept in a cookie (visitors without an account). */
export const visitorId = () => { const v = cookies().get(VID)?.value; return v && /^[a-f0-9]{32,64}$/.test(v) ? v : undefined; };

/** Reaction counts, "what I chose" and "did I save it" for many posts at once: three queries however long the feed is. */
export async function reactionStates(ids: string[], userId?: string, visitor?: string): Promise<Record<string, ReactionState>> {
  const out: Record<string, ReactionState> = {};
  for (const id of ids) out[id] = { counts: Object.fromEntries(KINDS.map((k) => [k, 0])), mine: null, saved: false, signedIn: !!userId };
  if (!ids.length) return out;
  const counts = await q<{ id: string; kind: string; n: number }>(
    `select article_id::text as id, kind, sum(n)::int as n from (
       select article_id, kind, count(*) as n from reactions where article_id = any($1::uuid[]) group by 1, 2
       union all select article_id, kind, count(*) from guest_reactions where article_id = any($1::uuid[]) group by 1, 2) t group by 1, 2`, [ids]);
  for (const r of counts) if (out[r.id]) out[r.id].counts[r.kind] = r.n;
  if (userId) {
    for (const r of await q<{ id: string; kind: string }>('select article_id::text as id, kind from reactions where user_id = $2 and article_id = any($1::uuid[])', [ids, userId])) if (out[r.id]) out[r.id].mine = r.kind;
    for (const r of await q<{ id: string }>('select article_id::text as id from saves where user_id = $2 and article_id = any($1::uuid[])', [ids, userId])) if (out[r.id]) out[r.id].saved = true;
  } else if (visitor) {
    for (const r of await q<{ id: string; kind: string }>('select article_id::text as id, kind from guest_reactions where visitor = $2 and article_id = any($1::uuid[])', [ids, visitor])) if (out[r.id]) out[r.id].mine = r.kind;
  }
  return out;
}
