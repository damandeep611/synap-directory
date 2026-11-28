export default function HomeLoading() {
  return (
    <div className="px-5 sm:px-9 pt-4 pb-16">
      {/* Top-right bar placeholder */}
      <div className="flex items-center justify-end gap-2.5">
        <div className="h-5 w-40 rounded-[6px] bg-[var(--bg-chip)] animate-pulse" />
      </div>

      {/* Hero */}
      <div className="max-w-[760px] mx-auto pt-12 sm:pt-14 flex flex-col items-center gap-3.5 text-center">
        <div className="h-7 w-48 rounded-full bg-[var(--bg-chip)] animate-pulse" />
        <div className="h-10 sm:h-11 w-72 sm:w-96 rounded-[10px] bg-[var(--bg-chip)] animate-pulse" />
        <div className="h-4 w-full max-w-[480px] rounded-[6px] bg-[var(--bg-card)] animate-pulse" />
        <div className="h-4 w-3/4 max-w-[340px] rounded-[6px] bg-[var(--bg-card)] animate-pulse" />
      </div>

      {/* Search box frame */}
      <div className="max-w-[760px] mx-auto mt-[30px] bg-[var(--bg-raised)] border border-white/10 rounded-[16px] pt-3.5 pr-3 pb-3 pl-[18px] flex flex-col gap-3.5">
        <div className="h-9" />
        <div className="flex items-center gap-2 h-[34px]" />
      </div>

      {/* Recently added */}
      <section className="max-w-[1080px] mx-auto mt-16 flex flex-col gap-3.5">
        <div className="flex items-baseline justify-between">
          <div className="h-5 w-32 rounded-[6px] bg-[var(--bg-chip)] animate-pulse" />
          <div className="h-4 w-24 rounded-[6px] bg-[var(--bg-card)] animate-pulse" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="flex flex-col rounded-[14px] overflow-hidden bg-[var(--bg-card)] border border-[var(--border)]"
            >
              <div className="px-1.5 pt-1.5">
                <div className="h-[128px] rounded-[10px] bg-[var(--bg-raised)] animate-pulse" />
              </div>
              <div className="px-3.5 pt-3 pb-3.5 flex flex-col gap-2">
                <div className="h-4 w-3/4 rounded bg-[var(--bg-chip)] animate-pulse" />
                <div className="h-3.5 w-full rounded bg-[var(--bg-raised)] animate-pulse" />
                <div className="h-3 w-1/2 rounded bg-[var(--bg-raised)] animate-pulse mt-1" />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Browse */}
      <section className="max-w-[1080px] mx-auto mt-12 flex flex-col gap-3.5">
        <div className="h-5 w-20 rounded-[6px] bg-[var(--bg-chip)] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="flex flex-col gap-3 p-4 rounded-[14px] bg-[var(--bg-card)] border border-[var(--border)]"
            >
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-[10px] bg-[var(--bg-raised)] animate-pulse" />
                <div className="h-4 w-6 rounded bg-[var(--bg-raised)] animate-pulse" />
              </div>
              <div className="h-4 w-2/3 rounded bg-[var(--bg-chip)] animate-pulse" />
              <div className="h-3.5 w-full rounded bg-[var(--bg-raised)] animate-pulse" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
