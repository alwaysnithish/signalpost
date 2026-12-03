'use server';
import { randomBytes } from 'node:crypto';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { q } from '@/lib/db';
import { allow } from '@/lib/ratelimit';
import { validEmail } from '@/lib/password';

const KINDS = ['help', 'copyright', 'privacy', 'legal', 'other'];
const back = (m: string): never => redirect('/support?error=' + encodeURIComponent(m));

export async function submitCase(fd: FormData) {
  const ip = (headers().get('x-forwarded-for') ?? 'local').split(',')[0].trim();
  if (!(await allow(`case:${ip}`, 5, 3600))) back('Too many requests. Try again later.');
  const kind = String(fd.get('kind') ?? ''), email = String(fd.get('email') ?? '').trim().toLowerCase();
  const url = String(fd.get('url') ?? '').trim().slice(0, 500), details = String(fd.get('details') ?? '').trim();
  if (!KINDS.includes(kind) || !validEmail(email)) back('Enter a valid email and choose a request type.');
  if (details.length < 10 || details.length > 4000) back('Describe the issue in 10 to 4000 characters.');
  const ref = 'SP-C-' + randomBytes(4).toString('hex').toUpperCase();
  await q('insert into support_requests(case_ref, kind, contact_email, url, details) values ($1, $2, $3, $4, $5)', [ref, kind, email, url || null, details]);
  redirect('/support/track?case=' + ref + '&new=1');
}
