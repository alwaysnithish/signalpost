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
}

/** Tell every signed-up user who wants this kind of alert (once per link, within their daily limit). Returns how many were notified. */
export async function notifyAll(kind: string, body: string, link: string): Promise<number> {
  const r = await q<{ n: number }>(
    `with ins as (
       insert into notifications(user_id, kind, body, link)
       select u.id, $1::text, $2::text, $3::text from users u
       where coalesce((select $1::text = any(p.kinds) from notification_preferences p where p.user_id = u.id), true)
         and (select count(*) from notifications n where n.user_id = u.id and n.created_at > now() - interval '1 day')
             < coalesce((select p.daily_limit from notification_preferences p where p.user_id = u.id), 10)
         and not exists (select 1 from notifications n where n.user_id = u.id and n.kind = $1::text and n.link = $3::text)
       returning 1)
     select count(*)::int as n from ins`, [kind, body.slice(0, 200), link]).catch(() => [{ n: 0 }]);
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
