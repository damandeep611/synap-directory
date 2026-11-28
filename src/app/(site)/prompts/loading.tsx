export default function PromptsLoading() {
  return (
    <div className="flex flex-col">
      <div className="px-6 sm:px-8 pt-6 pb-4 flex items-center justify-between gap-4 border-b border-[var(--border)]">
        <div className="flex flex-col gap-2">
          <div className="h-7 w-32 rounded-[8px] bg-[var(--bg-chip)] animate-pulse" />
          <div className="h-4 w-64 rounded-[6px] bg-[var(--bg-card)] animate-pulse" />
        </div>
        <div className="h-8 w-28 rounded-[8px] bg-[var(--bg-card)] animate-pulse" />
      </div>
      <div className="px-6 sm:px-8 pt-5 pb-10 grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="rounded-[12px] bg-[var(--bg-card)] border border-[var(--border)] p-4 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="h-4 w-2/3 rounded bg-[var(--bg-chip)] animate-pulse" />
              <div className="h-6 w-14 rounded-[6px] bg-[var(--bg-raised)] animate-pulse" />
            </div>
            <div className="h-16 rounded-[8px] bg-[var(--bg-inset)] animate-pulse" />
            <div className="h-3 w-1/3 rounded bg-[var(--bg-raised)] animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}
