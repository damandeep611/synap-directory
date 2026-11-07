/** Skeleton shown while any page segment is loading. */
export default function Loading() {
  return (
    <div className="animate-pulse px-4 pb-24 pt-8 sm:px-6" aria-busy="true" aria-label="Loading">
      <div className="mb-3 h-3 w-24 rounded bg-white/5" />
      <div className="mb-8 h-8 w-64 rounded bg-white/10" />
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="space-y-3">
            <div className="aspect-video rounded-xl bg-white/5" />
            <div className="h-4 w-3/4 rounded bg-white/5" />
            <div className="h-3 w-full rounded bg-white/[0.03]" />
          </div>
        ))}
      </div>
    </div>
  );
}
