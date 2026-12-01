"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  Link2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { DynamicIcon } from "@/components/shell/DynamicIcon";
import { formatAddedLong } from "@/lib/format";
import type { BookmarkItem } from "@/lib/queries/bookmarks";
import { Thumbnail } from "./Thumbnail";

type DetailModalProps = {
  items: BookmarkItem[];
  activeId: string | null;
  isAdmin: boolean;
  onClose: () => void;
  onSelectId: (id: string) => void;
};

export function DetailModal({
  items,
  activeId,
  isAdmin,
  onClose,
  onSelectId,
}: DetailModalProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const currentIndex = useMemo(
    () => (activeId ? items.findIndex((b) => b.id === activeId) : -1),
    [activeId, items]
  );
  const bookmark = currentIndex >= 0 ? items[currentIndex] : null;
  const copied = bookmark ? copiedId === bookmark.id : false;

  const related = useMemo(() => {
    if (!bookmark) return [];
    const sameCat = items.filter(
      (b) => b.id !== bookmark.id && b.categoryId === bookmark.categoryId
    );
    const others = items.filter(
      (b) => b.id !== bookmark.id && b.categoryId !== bookmark.categoryId
    );
    return [...sameCat, ...others].slice(0, 3);
  }, [bookmark, items]);

  useEffect(() => {
    if (!bookmark) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || target?.isContentEditable) {
        return;
      }

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        const prevIdx =
          currentIndex > 0 ? currentIndex - 1 : items.length - 1;
        if (items[prevIdx]) onSelectId(items[prevIdx].id);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        const nextIdx =
          currentIndex < items.length - 1 ? currentIndex + 1 : 0;
        if (items[nextIdx]) onSelectId(items[nextIdx].id);
      } else if (e.key === "Enter" && tag !== "button" && tag !== "a") {
        if (bookmark.url) {
          window.open(bookmark.url, "_blank", "noopener,noreferrer");
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [bookmark, currentIndex, items, onSelectId]);

  const handleCopy = async () => {
    if (!bookmark?.url) return;
    try {
      await navigator.clipboard.writeText(bookmark.url);
      setCopiedId(bookmark.id);
      setTimeout(() => setCopiedId((prev) => (prev === bookmark.id ? null : prev)), 2000);
    } catch {
      toast.error("Could not copy link");
    }
  };

  if (!bookmark) return null;

  const initial = (bookmark.title.trim()[0] ?? "?").toUpperCase();

  return (
    <Dialog open={Boolean(bookmark)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex flex-col w-[980px] max-w-[calc(100vw-32px)] sm:max-w-[980px] max-h-[calc(100dvh-32px)] p-0 gap-0 bg-[var(--bg-dialog)] border border-white/10 rounded-[18px] shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_40px_100px_-24px_rgba(0,0,0,0.9)] overflow-hidden"
      >
        <DialogTitle className="sr-only">{bookmark.title}</DialogTitle>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-3 z-10 w-8 h-8 flex items-center justify-center rounded-[9px] bg-[var(--bg-overlay)] border border-white/10 text-[var(--text-soft)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-1)] transition-colors cursor-pointer"
        >
          <X size={14} strokeWidth={2.2} />
        </button>

        {/* Two columns on md+, one scrolling column on small screens */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar md:grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          {/* Left: preview, description, notes */}
          <div className="min-w-0 flex flex-col pb-5">
            <div className="m-2 mb-0 shrink-0">
              <Thumbnail
                title={bookmark.title}
                imageUrl={bookmark.imageUrl}
                heightClass="h-[220px] md:h-[300px]"
                className="bg-[var(--bg-chip)]"
              />
            </div>

            {bookmark.description && (
              <p className="mx-6 mt-4 mb-0 text-[14.5px] leading-[1.6] text-[var(--text-soft)]">
                {bookmark.description}
              </p>
            )}

            {bookmark.notes && bookmark.notes.trim() !== "" && (
              <div className="mx-6 mt-4 flex flex-col gap-2 px-4 py-3.5 rounded-[12px] bg-[var(--bg-card-hover)] border border-white/[0.06]">
                <span className="text-[12.5px] font-medium text-[var(--text-3)]">
                  When to use it
                </span>
                <p className="m-0 text-[14px] leading-[1.6] text-[var(--text-nav)]">
                  {bookmark.notes}
                </p>
              </div>
            )}
          </div>

          {/* Right: header, actions, meta, tags, related */}
          <div className="min-w-0 flex flex-col gap-5 px-6 pt-2 md:pt-6 pb-5 md:border-l md:border-[var(--border)]">
            <div className="flex items-start gap-3.5 md:pr-10">
              <span className="w-10 h-10 shrink-0 rounded-[11px] bg-[color-mix(in_srgb,var(--cat-blue)_16%,var(--bg-panel))] text-[var(--cat-blue)] flex items-center justify-center text-[17px] font-bold">
                {initial}
              </span>
              <div className="flex-1 min-w-0 flex flex-col gap-1">
                <h2 className="m-0 text-[21px] leading-[1.25] font-semibold tracking-[-0.02em] text-[var(--text-1)] break-words">
                  {bookmark.title}
                </h2>
                <span className="text-[13px] text-[var(--text-3)] truncate">
                  {bookmark.kindName}
                  {bookmark.domain ? ` · ${bookmark.domain}` : ""}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {bookmark.url && (
                <a
                  href={bookmark.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    if (typeof navigator !== "undefined" && navigator.sendBeacon) {
                      navigator.sendBeacon(`/api/bookmarks/${bookmark.id}/click`);
                    }
                  }}
                  className="h-9 flex-1 flex items-center justify-center gap-1.5 px-3.5 rounded-[9px] bg-[var(--text-1)] text-[var(--bg-app)] text-[13.5px] font-medium no-underline hover:opacity-90 transition-opacity"
                >
                  Open site
                  <ArrowUpRight size={14} strokeWidth={2.3} />
                </a>
              )}

              {bookmark.url && (
                <button
                  type="button"
                  onClick={handleCopy}
                  aria-label={copied ? "Link copied" : "Copy link"}
                  className="w-9 h-9 shrink-0 flex items-center justify-center border border-white/10 rounded-[9px] bg-transparent hover:bg-white/[0.06] transition-colors cursor-pointer"
                  style={{ color: copied ? "var(--success)" : "var(--text-soft)" }}
                >
                  {copied ? (
                    <Check size={15} strokeWidth={2.6} />
                  ) : (
                    <Link2 size={15} strokeWidth={1.9} />
                  )}
                </button>
              )}

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => toast.info("Quick-edit opens in Phase 6")}
                  className="h-9 shrink-0 flex items-center px-3 border border-white/10 rounded-[9px] text-[13.5px] text-[var(--text-soft)] hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  Edit
                </button>
              )}
            </div>

            <dl className="m-0 grid grid-cols-[84px_minmax(0,1fr)] gap-x-3 gap-y-2.5 content-start text-[13px]">
              <dt className="text-[var(--text-4)]">Category</dt>
              <dd className="m-0 flex items-center gap-1.5 min-w-0">
                {bookmark.categoryPath ? (
                  <>
                    <DynamicIcon
                      name={bookmark.categoryIcon}
                      size={13}
                      strokeWidth={1.9}
                      style={{ color: bookmark.categoryColor ?? "var(--text-3)" }}
                      className="shrink-0"
                    />
                    <Link
                      href={`/c/${bookmark.categoryPath}`}
                      onClick={onClose}
                      className="truncate no-underline text-[var(--text-soft)] hover:text-[var(--text-1)]"
                    >
                      {bookmark.categoryBreadcrumb}
                    </Link>
                  </>
                ) : (
                  <span className="text-[var(--text-3)]">Uncategorized</span>
                )}
              </dd>

              <dt className="text-[var(--text-4)]">Kind</dt>
              <dd className="m-0 text-[var(--text-soft)]">{bookmark.kindName}</dd>

              <dt className="text-[var(--text-4)]">Added</dt>
              <dd className="m-0 text-[var(--text-soft)]">
                {formatAddedLong(bookmark.createdAt)}
              </dd>

              {isAdmin && (
                <>
                  <dt className="text-[var(--text-4)]">Visibility</dt>
                  <dd className="m-0 text-[var(--text-soft)] capitalize">
                    {bookmark.visibility}
                  </dd>
                </>
              )}
            </dl>

            {bookmark.tags.length > 0 && (
              <div className="flex gap-1.5 flex-wrap">
                {bookmark.tags.map((tag) => (
                  <Link
                    key={tag.id}
                    href={`/library?tags=${encodeURIComponent(tag.slug)}`}
                    onClick={onClose}
                    className="h-[26px] inline-flex items-center px-2.5 rounded-[7px] bg-[var(--bg-hover)] hover:bg-white/10 text-[12.5px] text-[var(--text-soft)] no-underline transition-colors"
                  >
                    {tag.name}
                  </Link>
                ))}
              </div>
            )}

            {related.length > 0 && (
              <div className="flex flex-col gap-1">
                <span className="text-[12.5px] font-medium text-[var(--text-3)] pb-1">
                  Related
                </span>
                {related.map((rel) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onSelectId(rel.id)}
                    className="flex items-center gap-3 px-2.5 py-2 -mx-2.5 rounded-[10px] hover:bg-white/[0.06] transition-colors text-left cursor-pointer"
                  >
                    <span className="w-[30px] h-[30px] shrink-0 rounded-[8px] bg-[var(--bg-chip)] flex items-center justify-center text-[12.5px] font-semibold text-[var(--text-nav)]">
                      {(rel.title.trim()[0] ?? "?").toUpperCase()}
                    </span>
                    <span className="flex-1 min-w-0 flex flex-col gap-px">
                      <span className="text-[13.5px] font-medium text-[var(--text-1)] truncate">
                        {rel.title}
                      </span>
                      <span className="text-[12.5px] text-[var(--text-3)] truncate">
                        {rel.description || rel.domain || rel.kindName}
                      </span>
                    </span>
                    <ChevronRight
                      size={13}
                      strokeWidth={2.2}
                      className="text-[var(--text-4)] shrink-0"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer keyboard hints */}
        <div className="shrink-0 flex items-center gap-3.5 flex-wrap px-6 py-[11px] border-t border-[var(--border)] bg-[var(--bg-sunken)] text-[12px] text-[var(--text-3)]">
          <span className="flex items-center gap-1.5">
            <kbd className="font-mono text-[10.5px] px-[5px] py-px rounded-[4px] bg-[var(--bg-chip)] text-[var(--text-soft)]">
              esc
            </kbd>
            Close
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="font-mono text-[10.5px] px-[5px] py-px rounded-[4px] bg-[var(--bg-chip)] text-[var(--text-soft)]">
              ←→
            </kbd>
            Previous / next
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="font-mono text-[10.5px] px-[5px] py-px rounded-[4px] bg-[var(--bg-chip)] text-[var(--text-soft)]">
              ↵
            </kbd>
            Open site
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
