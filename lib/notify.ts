import { q } from './db';
/** In-site notification. Skipped when the user disabled this kind, or has reached their daily limit. */
export async function notify(userId: string, kind: string, body: string, link: string) {
  await q(
    `insert into notifications(user_id, kind, body, link)
     select $1::uuid, $2::text, $3::text, $4::text
     where coalesce((select $2::text = any(p.kinds) from notification_preferences p where p.user_id = $1::uuid), true)
       and (select count(*) from notifications n where n.user_id = $1::uuid and n.created_at > now() - interval '1 day')
           < coalesce((select p.daily_limit from notification_preferences p where p.user_id = $1::uuid), 10)`,
    [userId, kind, body, link]);
  await trim([userId]);
}

/** Only the last 10 alerts are kept for each reader. */
export const KEEP = 10;
export async function trim(userIds?: string[]) {
  await q(`delete from notifications n using (select id, row_number() over (partition by user_id order by created_at desc, id desc) as rn from notifications ${userIds ? 'where user_id = any($2::uuid[])' : ''}) r
           where n.id = r.id and r.rn > $1::int`, userIds ? [KEEP, userIds] : [KEEP]).catch(() => {});
}

/** Tell every signed-up user who wants this kind of alert (once per link, within their daily limit). Returns how many were notified. */
export async function notifyAll(kind: string, body: string, link: string): Promise<number> {
  // "Announced already?" is remembered separately, so erasing alerts after they are read can never cause the same post to be announced twice.
  const r = await q<{ n: number }>(
    `with first as (insert into notified(kind, link) values ($1::text, $3::text) on conflict do nothing returning 1),
          ins as (
       insert into notifications(user_id, kind, body, link)
       select u.id, $1::text, $2::text, $3::text from users u
       where exists (select 1 from first)
         and coalesce((select $1::text = any(p.kinds) from notification_preferences p where p.user_id = u.id), true)
         and (select count(*) from notifications n where n.user_id = u.id and n.created_at > now() - interval '1 day')
             < coalesce((select p.daily_limit from notification_preferences p where p.user_id = u.id), 10)
       returning 1)
     select count(*)::int as n from ins`, [kind, body.slice(0, 200), link]).catch(() => [{ n: 0 }]);
  if (r[0]?.n) {
    await trim();
    await q("delete from notified where created_at < now() - interval '45 days'").catch(() => {});
  }
  return r[0]?.n ?? 0;
}

/** Alerts for posts published in the last hour that have not been announced yet. Safe to call as often as you like. */
export async function notifyFreshPosts(): Promise<void> {
  const rows = await q<{ title: string; slug: string; lang: string }>(
    `select t.title, t.slug, t.lang from articles a join article_translations t on t.article_id = a.id
      where a.status in ('published','corrected') and t.status = 'published' and a.published_at > now() - interval '1 hour'
        and t.lang = (select t2.lang from article_translations t2 where t2.article_id = a.id and t2.status = 'published' order by (t2.lang = 'en') desc limit 1)
      order by a.published_at desc limit 5`).catch(() => []);
  for (const r of rows) await notifyAll('post', `New: ${r.title}`, r.lang === 'te' ? `/te/${r.slug}` : `/${r.slug}`);
}
