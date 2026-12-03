export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="space-y-3">
      {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-28 rounded-[22px]" />)}
    </div>
  );
}
