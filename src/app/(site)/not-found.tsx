import Link from "next/link";

export default function SiteNotFound() {
  return (
    <div className="px-6 sm:px-8 py-20 flex flex-col items-center justify-center text-center gap-3">
      <span className="text-[12px] font-mono text-[var(--text-4)]">404</span>
      <h1 className="m-0 text-[22px] font-semibold tracking-[-0.02em] text-[var(--text-1)]">
        Page not found
      </h1>
      <p className="m-0 max-w-[380px] text-[14px] text-[var(--text-3)]">
        That bookmark, category, or page doesn&apos;t exist or isn&apos;t
        visible.
      </p>
      <div className="mt-2 flex items-center gap-2">
        <Link
          href="/"
          className="inline-flex items-center h-8 px-3.5 rounded-[8px] bg-[var(--text-1)] text-[var(--bg-app)] text-[13px] font-medium no-underline hover:opacity-90 transition-opacity"
        >
          Go home
        </Link>
        <Link
          href="/library"
          className="inline-flex items-center h-8 px-3.5 rounded-[8px] border border-[var(--border-strong)] text-[13px] text-[var(--text-2)] no-underline hover:bg-[var(--bg-hover)] transition-colors"
        >
          Browse library
        </Link>
      </div>
    </div>
  );
}
