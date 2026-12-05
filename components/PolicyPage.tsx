import { config } from '@/lib/config';
export default function PolicyPage({ title, paras }: { title: string; paras: string[] }) {
  return (
    <article className="glass space-y-3 rounded-3xl p-6">
      <h1 className="text-2xl font-extrabold">{title}</h1>
      {paras.map((p, i) => <p key={i} className="text-[var(--t2)]">{p}</p>)}
      <p className="pt-2 text-sm text-[var(--mu)]">Draft wording for {config.brand}. Have it reviewed by your legal adviser before launch.</p>
    </article>
  );
}
