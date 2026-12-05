'use server';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { newToken, sha256 } from '@/lib/password';
import { sendMail } from '@/lib/mail';
import { allow } from '@/lib/ratelimit';
import { originOf } from '@/lib/site';
import { config } from '@/lib/config';

export async function resendVerification() {
  const u = await getUser();
  if (!u) redirect('/login');
  if (u.verified) redirect('/account');
  if (!(await allow(`verify:${u.id}`, 3, 3600))) redirect('/account?error=' + encodeURIComponent('Too many requests. Try again later.'));
  await q("update auth_tokens set used_at = now() where user_id = $1::uuid and kind = 'verify' and used_at is null", [u.id]);
  const t = newToken();
  await q("insert into auth_tokens(token_hash, user_id, kind, expires_at) values ($1, $2::uuid, 'verify', now() + interval '3 days')", [sha256(t), u.id]);
  await sendMail(u.email, `Confirm your ${config.brand} email`, `Confirm your email within three days:\n${originOf(headers())}/verify-email?token=${t}`).catch(() => {});
  redirect('/account?error=' + encodeURIComponent('A new confirmation link has been sent to your email.'));
}
