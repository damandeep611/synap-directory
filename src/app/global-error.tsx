"use client";

import "./globals.css";

/** Last-resort boundary for errors thrown by the root layout itself. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh items-center justify-center bg-black p-6 font-sans text-white">
        <div className="max-w-sm rounded-xl border border-white/10 bg-[#111111] p-6 text-center">
          <h1 className="mb-2 text-[15px] font-semibold">Something went wrong</h1>
          <p className="mb-5 text-[13px] text-zinc-400">The site couldn&apos;t load. This is usually a temporary connection problem.</p>
          <button
            type="button"
            onClick={reset}
            className="h-10 rounded-lg border border-white bg-white px-4 text-[13px] font-medium text-zinc-950 hover:bg-zinc-200"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
