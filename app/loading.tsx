// Shown instantly while a page loads, so navigation feels immediate instead of blank.
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading" role="status" className="feed-wide">
      <div className="tabs" aria-hidden="true"><a><span className="sk" style={{ width: 56, height: 14 }} /></a><a><span className="sk" style={{ width: 64, height: 14 }} /></a></div>
      <ul className="feed" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <li key={i} className="fc post" style={{ borderRadius: 0 }}>
            <div className="post-head"><span className="sk" style={{ width: 44, height: 44, borderRadius: 12 }} /><div className="flex-1 space-y-2"><span className="sk block" style={{ width: '38%', height: 12 }} /><span className="sk block" style={{ width: '55%', height: 10 }} /></div></div>
            <div className="mt-3 space-y-2"><span className="sk block" style={{ width: '92%', height: 14 }} /><span className="sk block" style={{ width: '70%', height: 14 }} /></div>
            {i !== 1 && <span className="sk mt-3 block" style={{ width: '100%', aspectRatio: '16 / 9', borderRadius: 16 }} />}
            <div className="h-10" />
          </li>
        ))}
      </ul>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
