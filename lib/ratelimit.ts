import { q } from './db';
/** Returns true when the call is allowed. Fixed window stored in Postgres (no extra service). */
export async function allow(key: string, max: number, windowSec: number): Promise<boolean> {
  const r = await q<{ count: number }>(
    `insert into rate_limits(key,count,window_start) values($1,1,now())
     on conflict (key) do update set
       count = case when rate_limits.window_start < now() - make_interval(secs => $2) then 1 else rate_limits.count + 1 end,
       window_start = case when rate_limits.window_start < now() - make_interval(secs => $2) then now() else rate_limits.window_start end
     returning count`, [key, windowSec]);
  return r[0].count <= max;
}
