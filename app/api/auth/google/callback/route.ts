import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { createSession } from '@/lib/auth';
import { originOf } from '@/lib/site';

export async function GET(req: NextRequest) {
  const o = originOf(req.headers);
  const back = (msg: string) => NextResponse.redirect(new URL('/login?error=' + encodeURIComponent(msg), o));
  const code = req.nextUrl.searchParams.get('code'), state = req.nextUrl.searchParams.get('state');
  if (!code || !state || state !== req.cookies.get('sp_oauth_state')?.value) return back('Google sign-in failed. Try again.');
  const tok = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, redirect_uri: `${o}/api/auth/google/callback`, grant_type: 'authorization_code' }),
  });
  if (!tok.ok) return back('Google sign-in failed. Try again.');
  const { access_token } = await tok.json();
  const info = await (await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { authorization: `Bearer ${access_token}` } })).json();
  if (!info.sub || !info.email || info.email_verified !== true) return back('Your Google email is not verified.');
  const email = String(info.email).toLowerCase();
  let uid = (await q<{ user_id: string }>("select user_id from oauth_accounts where provider='google' and provider_id=$1", [info.sub]))[0]?.user_id;
  if (!uid) {
    uid = (await q<{ id: string }>('select id from users where email=$1', [email]))[0]?.id;
    if (!uid) {
      uid = (await q<{ id: string }>('insert into users(email,display_name,email_verified_at) values($1,$2,now()) returning id', [email, info.name ?? null]))[0].id;
      await q("insert into user_roles(user_id,role) values($1,'reader')", [uid]);
    }
    await q("insert into oauth_accounts(provider,provider_id,user_id) values('google',$1,$2) on conflict do nothing", [info.sub, uid]);
  }
  await createSession(uid);
  const res = NextResponse.redirect(new URL('/account', o));
  res.cookies.delete('sp_oauth_state');
  return res;
}
