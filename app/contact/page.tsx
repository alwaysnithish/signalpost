import Link from 'next/link';
import { config } from '@/lib/config';
export const metadata = { title: 'Contact' };
export default function Page() {
  return (
    <article className="glass rounded-lg p-6 sm:p-8">
      <h1 className="text-[2rem]">Contact {config.brand}</h1>
      <div className="article mt-4">
        <p>Questions, corrections and removal requests all go through one place so that nothing gets lost. Open a request on the <Link href="/support">Help and requests</Link> page.</p>
        <p>If your request is about a particular story, include its story ID (for example SP-000123). You will receive a case number, and you can follow progress on the <Link href="/support/track">tracking page</Link>.</p>
      </div>
    </article>
  );
}
