"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/cn";

/** Debounced search box that writes `?q=` (and resets `?page`). Only navigates when the text actually changes. */
export default function PromptSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const initial = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(initial);
  const [isPending, startTransition] = useTransition();
  const last = useRef(initial);

  useEffect(() => {
    const value = query.trim();
    if (value === last.current) return;
    const timeout = setTimeout(() => {
      last.current = value;
      const params = new URLSearchParams(searchParams.toString());
      if (value) params.set("q", value);
      else params.delete("q");
      params.delete("page");
      const qs = params.toString();
      startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
    }, 300);
    return () => clearTimeout(timeout);
  }, [query, pathname, router, searchParams]);

  return (
    <div className="relative w-full max-w-xl">
      <Search
        aria-hidden
        className={cn(
          "pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2",
          isPending ? "animate-pulse text-amber-400" : "text-zinc-500",
        )}
      />
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        maxLength={100}
        placeholder="Search prompts…"
        aria-label="Search prompts"
        className="w-full rounded-xl border border-white/10 bg-zinc-900/90 py-2.5 pl-11 pr-10 text-[13px] text-white placeholder:text-zinc-500 focus:border-white/25 focus:outline-none"
      />
      {query && (
        <button
          type="button"
          onClick={() => setQuery("")}
          aria-label="Clear search"
          className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 transition-colors hover:text-white"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}
