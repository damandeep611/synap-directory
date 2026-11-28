export default function ManageLoading() {
  return (
    <div className="px-6 sm:px-8 pt-6 pb-12 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <div className="h-7 w-40 rounded-[8px] bg-[var(--bg-chip)] animate-pulse" />
        <div className="h-8 w-28 rounded-[8px] bg-[var(--bg-card)] animate-pulse" />
      </div>
      <div className="h-10 w-full rounded-[10px] bg-[var(--bg-card)] animate-pulse" />
      <div className="rounded-[12px] bg-[var(--bg-card)] border border-[var(--border)] overflow-hidden">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="h-12 px-4 flex items-center gap-4 border-b border-[var(--border)] last:border-b-0"
          >
            <div className="w-4 h-4 rounded bg-[var(--bg-chip)] animate-pulse" />
            <div className="h-4 w-48 rounded bg-[var(--bg-chip)] animate-pulse" />
            <div className="h-4 w-24 rounded bg-[var(--bg-raised)] animate-pulse ml-auto" />
          </div>
        ))}
      </div>
    </div>
  );
}
