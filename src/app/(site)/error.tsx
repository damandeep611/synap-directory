"use client";

import Link from "next/link";

export default function SiteError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="px-6 sm:px-8 py-20 flex flex-col items-center justify-center text-center gap-3">
      <span className="text-[12px] font-mono text-[var(--danger)]">
        Something went wrong
      </span>
      <h1 className="m-0 text-[22px] font-semibold tracking-[-0.02em] text-[var(--text-1)]">
        Couldn&apos;t load this page
      </h1>
      <p className="m-0 max-w-[380px] text-[14px] text-[var(--text-3)]">
        An unexpected error occurred while loading this view. You can try again
        or return home.
      </p>
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex items-center h-8 px-3.5 rounded-[8px] bg-[var(--text-1)] text-[var(--bg-app)] text-[13px] font-medium cursor-pointer hover:opacity-90 transition-opacity"
        >
          Try again
        </button>
        <Link
          href="/"
          className="inline-flex items-center h-8 px-3.5 rounded-[8px] border border-[var(--border-strong)] text-[13px] text-[var(--text-2)] no-underline hover:bg-[var(--bg-hover)] transition-colors"
        >
          Go home
        </Link>
      </div>
    </div>
  );
}
