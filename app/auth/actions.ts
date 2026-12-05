'use server';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { q } from '@/lib/db';
import { createSession, destroySession } from '@/lib/auth';
import { hashPassword, verifyPassword, sha256, newToken, validEmail, validPassword } from '@/lib/password';
import { allow } from '@/lib/ratelimit';
import { sendMail } from '@/lib/mail';
import { config } from '@/lib/config';
import { originOf } from '@/lib/site';

const ip = () => headers().get('x-forwarded-for')?.split(',')[0].trim() ?? 'local';
function fail(to: string, msg: string): never { redirect(`${to}?error=${encodeURIComponent(msg)}`); }
const field = (fd: FormData, k: string) => String(fd.get(k) ?? '');

export async function register(fd: FormData) {
  const email = field(fd, 'email').trim().toLowerCase(), pw = field(fd, 'password'), name = field(fd, 'name').trim().slice(0, 80);
  if (!(await allow(`reg:${ip()}`, 5, 3600))) fail('/register', 'Too many attempts. Try again later.');
  if (!validEmail(email) || !validPassword(pw)) fail('/register', 'Enter a valid email and a password of at least 10 characters.');
  const u = (await q<{ id: string }>('insert into users(email,display_name,password_hash) values($1,$2,$3) on conflict (email) do nothing returning id',
    [email, name || null, await hashPassword(pw)]))[0];
  if (!u) fail('/register', 'This email cannot be used. Sign in or reset your password.');
  await q("insert into user_roles(user_id,role) values($1,'reader')", [u.id]);
  const vt = newToken();
  await q("insert into auth_tokens(token_hash,user_id,kind,expires_at) values($1,$2,'verify',now() + interval '3 days')", [sha256(vt), u.id]);
  await sendMail(email, `Confirm your ${config.brand} email`, `Confirm your email within three days:\n${originOf(headers())}/verify-email?token=${vt}`).catch(() => {});
  await createSession(u.id);
  redirect('/account');
}

export async function login(fd: FormData) {
  const email = field(fd, 'email').trim().toLowerCase(), pw = field(fd, 'password');
  if (!(await allow(`login:${ip()}:${email}`, 10, 900))) fail('/login', 'Too many attempts. Try again in a few minutes.');
  const u = (await q<{ id: string; password_hash: string | null }>('select id, password_hash from users where email=$1', [email]))[0];
  if (!u || !u.password_hash || !(await verifyPassword(pw, u.password_hash))) fail('/login', 'Email or password is incorrect.');
  await createSession(u.id);
  redirect('/account');
}

export async function logout() { await destroySession(); redirect('/'); }

export async function forgot(fd: FormData) {
  const email = field(fd, 'email').trim().toLowerCase();
  if (!(await allow(`forgot:${ip()}`, 5, 3600))) fail('/forgot', 'Too many requests. Try again later.');
  const u = validEmail(email) ? (await q<{ id: string }>('select id from users where email=$1', [email]))[0] : undefined;
  if (u) {
    const t = newToken();
    await q("insert into auth_tokens(token_hash,user_id,kind,expires_at) values($1,$2,'reset',now() + interval '1 hour')", [sha256(t), u.id]);
    await sendMail(email, `Reset your ${config.brand} password`, `Open this link within one hour:\n${originOf(headers())}/reset?token=${t}\n\nIgnore this message if you did not ask for it.`);
  }
  redirect('/forgot?sent=1'); // same response whether or not the account exists
}

export async function resetPassword(fd: FormData) {
  const token = field(fd, 'token'), pw = field(fd, 'password');
  if (!validPassword(pw)) fail(`/reset?token=${token}`.split('?')[0], 'Use a password of at least 10 characters.');
  const row = (await q<{ user_id: string }>(
    "update auth_tokens set used_at = now() where token_hash=$1 and kind='reset' and used_at is null and expires_at > now() returning user_id", [sha256(token)]))[0];
  if (!row) fail('/forgot', 'That reset link is invalid or expired. Request a new one.');
  await q('update users set password_hash=$1 where id=$2', [await hashPassword(pw), row.user_id]);
  await q('delete from sessions where user_id=$1', [row.user_id]);
  redirect('/login?ok=1');
}
