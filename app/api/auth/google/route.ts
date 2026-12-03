import { NextRequest, NextResponse } from 'next/server';
import { newToken } from '@/lib/password';
import { originOf } from '@/lib/site';

export async function GET(req: NextRequest) {
  const o = originOf(req.headers);
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET)
    return NextResponse.redirect(new URL('/login?error=' + encodeURIComponent('Google sign-in is not configured.'), o));
  const state = newToken();
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: `${o}/api/auth/google/callback`, response_type: 'code', scope: 'openid email profile', state }).toString();
  const res = NextResponse.redirect(url);
  res.cookies.set('sp_oauth_state', state, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 600, secure: o.startsWith('https') });
  return res;
}
