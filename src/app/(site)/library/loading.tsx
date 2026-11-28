export default function LibraryLoading() {
  return (
    <div className="flex flex-col">
      <div className="px-6 sm:px-8 pt-6 pb-4 flex items-center justify-between gap-4 border-b border-[var(--border)]">
        <div className="flex flex-col gap-2">
          <div className="h-7 w-40 rounded-[8px] bg-[var(--bg-chip)] animate-pulse" />
          <div className="h-4 w-56 rounded-[6px] bg-[var(--bg-card)] animate-pulse" />
        </div>
        <div className="h-8 w-24 rounded-[8px] bg-[var(--bg-card)] animate-pulse" />
      </div>
      <div className="px-6 sm:px-8 pt-5 pb-12 grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-x-5 gap-y-7">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="flex flex-col rounded-[14px] overflow-hidden bg-[var(--bg-card)] border border-[var(--border)]"
          >
            <div className="p-1.5">
              <div className="h-[146px] rounded-[10px] bg-[var(--bg-raised)] animate-pulse" />
            </div>
            <div className="px-3.5 pt-2.5 pb-3.5 flex flex-col gap-2">
              <div className="h-4 w-3/4 rounded bg-[var(--bg-chip)] animate-pulse" />
              <div className="h-3.5 w-full rounded bg-[var(--bg-raised)] animate-pulse" />
              <div className="h-3 w-1/2 rounded bg-[var(--bg-raised)] animate-pulse mt-1" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
