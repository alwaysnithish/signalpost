export default function PolicyPage({ title, paras }: { title: string; paras: string[] }) {
  return (
    <article className="glass rounded-lg p-6 sm:p-8">
      <h1 className="text-[2rem]">{title}</h1>
      <div className="article mt-4">
        {paras.map((p, i) => <p key={i}>{p}</p>)}
      </div>
    </article>
  );
}
