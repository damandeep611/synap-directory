"use client";

import { Lock, Maximize2 } from "lucide-react";
import { formatAge } from "@/lib/format";
import type { BookmarkItem } from "@/lib/queries/bookmarks";

type BookmarkListProps = {
  items: BookmarkItem[];
  isAdmin: boolean;
  onOpenDetail: (id: string) => void;
};

export function BookmarkList({
  items,
  isAdmin,
  onOpenDetail,
}: BookmarkListProps) {
  const handleLinkClick = (bookmark: BookmarkItem) => {
    if (bookmark.url && typeof navigator !== "undefined" && navigator.sendBeacon) {
      navigator.sendBeacon(`/api/bookmarks/${bookmark.id}/click`);
    }
  };

  return (
    <div className="px-6 pb-12 pt-3.5 overflow-x-auto">
      <div className="min-w-[720px] flex flex-col">
        <div className="grid grid-cols-[minmax(0,2.4fr)_minmax(0,1.3fr)_90px_60px_36px] gap-4 px-2 py-2 text-[12px] text-[var(--text-4)] border-b border-white/[0.06]">
          <span>Name</span>
          <span>Tags</span>
          <span>Kind</span>
          <span className="text-right">Added</span>
          <span className="sr-only">Details</span>
        </div>

        {items.map((b) => {
          const initial = (b.title.trim()[0] ?? "?").toUpperCase();
          return (
            <div
              key={b.id}
              className="group grid grid-cols-[minmax(0,2.4fr)_minmax(0,1.3fr)_90px_60px_36px] gap-4 items-center px-2 py-[9px] rounded-[8px] hover:bg-white/[0.04] transition-colors"
            >
              <a
                href={b.url ?? "#"}
                target={b.url ? "_blank" : undefined}
                rel={b.url ? "noopener noreferrer" : undefined}
                onClick={(e) => {
                  if (!b.url) {
                    e.preventDefault();
                    onOpenDetail(b.id);
                    return;
                  }
                  handleLinkClick(b);
                }}
                className="flex items-center gap-3 min-w-0 no-underline text-inherit"
              >
                <span className="w-7 h-7 shrink-0 rounded-[7px] bg-[var(--bg-hover)] border border-white/[0.06] flex items-center justify-center text-[12px] font-semibold text-[var(--text-soft)]">
                  {initial}
                </span>
                <span className="flex flex-col min-w-0">
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="text-[13.5px] font-medium text-[var(--text-1)] truncate">
                      {b.title}
                    </span>
                    {isAdmin && b.visibility === "pro" && (
                      <span className="inline-flex items-center gap-1 h-[17px] px-1.5 rounded-[5px] bg-[var(--accent-soft)] text-[var(--accent-text)] text-[10.5px] font-medium shrink-0">
                        <Lock size={9} strokeWidth={2.4} />
                        Pro
                      </span>
                    )}
                  </span>
                  <span className="text-[12px] text-[var(--text-4)] truncate">
                    {b.domain ? `${b.domain}${b.description ? ` · ${b.description}` : ""}` : b.description ?? ""}
                  </span>
                </span>
              </a>

              <span className="text-[12.5px] text-[var(--text-3)] truncate">
                {b.tags.map((t) => t.name).join(", ") || "—"}
              </span>

              <span className="text-[12.5px] text-[var(--text-2)] truncate">
                {b.kindName}
              </span>

              <span className="text-[12px] text-[var(--text-4)] text-right">
                {formatAge(b.createdAt)}
              </span>

              <button
                type="button"
                onClick={() => onOpenDetail(b.id)}
                aria-label={`Details for ${b.title}`}
                className="w-7 h-7 flex items-center justify-center rounded-[6px] text-[var(--text-4)] opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 hover:bg-white/10 hover:text-[var(--text-1)] transition-all cursor-pointer"
              >
                <Maximize2 size={13} strokeWidth={1.9} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
