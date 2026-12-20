import { redirect } from 'next/navigation';
// The separate Telugu edition is gone: posts of every language now share one feed. Old /te links land on the home page.
export const dynamic = 'force-dynamic';
export default function Page() {
  redirect('/');
}
