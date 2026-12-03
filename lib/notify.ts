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
