import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { q } from './db';
import { newToken, sha256 } from './password';
import type { Role } from './policy';

const COOKIE = 'sp_session';
export type SessionUser = { id: string; email: string; display_name: string | null; roles: Role[]; verified: boolean };

export async function createSession(userId: string) {
  const t = newToken();
  await q("insert into sessions(token_hash,user_id,expires_at) values($1,$2,now() + interval '30 days')", [sha256(t), userId]);
  cookies().set(COOKIE, t, { httpOnly: true, sameSite: 'lax', path: '/', secure: process.env.NODE_ENV === 'production', maxAge: 30 * 86400 });
}
export async function destroySession() {
  const t = cookies().get(COOKIE)?.value;
  if (t) await q('delete from sessions where token_hash=$1', [sha256(t)]);
  cookies().delete(COOKIE);
}
export async function getUser(): Promise<SessionUser | null> {
  const t = cookies().get(COOKIE)?.value;
  if (!t) return null;
  const r = await q<SessionUser>(
    `select u.id, u.email, u.display_name, (u.email_verified_at is not null) as verified,
       coalesce(array_agg(ur.role) filter (where ur.role is not null), '{}') as roles
     from sessions s join users u on u.id = s.user_id left join user_roles ur on ur.user_id = u.id
     where s.token_hash = $1 and s.expires_at > now() group by u.id`, [sha256(t)]);
  return r[0] ?? null;
}
/** Server-side gate. Call at the top of every protected page and action. */
export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const u = await getUser();
  if (!u) redirect('/login');
  if (!u.roles.includes('admin') && !roles.some((r) => u.roles.includes(r))) redirect('/account?error=' + encodeURIComponent('You do not have access to that page.'));
  return u;
}
