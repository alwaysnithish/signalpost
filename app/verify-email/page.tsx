import Link from 'next/link';
import { q } from '@/lib/db';
import { sha256 } from '@/lib/password';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Confirm email' };
export default async function Page({ searchParams }: { searchParams: { token?: string } }) {
  const t = searchParams.token ?? '';
  let ok = false;
  if (/^[0-9a-f]{64}$/.test(t)) {
    const r = await q<{ user_id: string }>("update auth_tokens set used_at = now() where token_hash = $1 and kind = 'verify' and used_at is null and expires_at > now() returning user_id", [sha256(t)]);
    if (r[0]) { await q('update users set email_verified_at = now() where id = $1::uuid', [r[0].user_id]); ok = true; }
  }
  return (
    <div className="glass rounded-lg p-6" role="status">
      <h1 className="text-2xl font-extrabold">{ok ? 'Email confirmed' : 'Link not valid'}</h1>
      <p className="mt-2 text-[var(--text2)]">{ok ? 'Thank you. Your account is confirmed.' : 'This link is invalid or has expired. Sign in to your account to continue.'}</p>
      <Link href="/account" className="mt-4 inline-block text-brand underline">Go to your account</Link>
    </div>
  );
}
