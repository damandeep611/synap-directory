"use client";

import { Check, ChevronLeft, ChevronRight, Lock } from "lucide-react";
import { CategoryCommandPopover } from "@/components/admin/CategoryCommandPopover";
import { DynamicIcon } from "@/components/shell/DynamicIcon";
import { Button } from "@/components/ui/button";
import type {
  ManageBookmarkRow,
  ManageCategoryOption,
} from "@/lib/queries/manage";
import { cn } from "@/lib/utils";

type ManageTableProps = {
  rows: ManageBookmarkRow[];
  categories: ManageCategoryOption[];
  selectedSet: Set<string>;
  page: number;
  totalPages: number;
  totalFiltered: number;
  onPageChange: (page: number) => void;
  onToggleRow: (id: string, shiftKey: boolean) => void;
  onToggleAllPage: () => void;
  onEditBookmark: (id: string) => void;
  onAssignCategory: (id: string, categoryId: string | null) => Promise<void>;
};

function formatRelativeAge(isoDate: string): string {
  const diffMs = Math.max(0, Date.now() - new Date(isoDate).getTime());
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days === 0) return "today";
  if (days < 7) return `${days}d`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo`;
  const years = Math.floor(days / 365);
  return `${years}y`;
}

export function ManageTable({
  rows,
  categories,
  selectedSet,
  page,
  totalPages,
  totalFiltered,
  onPageChange,
  onToggleRow,
  onToggleAllPage,
  onEditBookmark,
  onAssignCategory,
}: ManageTableProps) {
  const selectedOnPage = rows.filter((r) => selectedSet.has(r.id)).length;
  const allOn = rows.length > 0 && selectedOnPage === rows.length;
  const someOn = selectedOnPage > 0 && !allOn;

  return (
    <div className="mt-3.5 mx-6 md:mx-8">
      <div className="overflow-x-auto -mx-2 px-2">
        <div
          role="table"
          aria-label="Bookmarks"
          className="min-w-[940px] flex flex-col"
        >
          <div
            role="row"
            className="grid grid-cols-[36px_minmax(0,2.1fr)_84px_minmax(0,1.7fr)_minmax(0,1.3fr)_84px_64px] gap-3 items-center h-[38px] px-2 text-[12px] text-[var(--text-4)] border-b border-[var(--border)]"
          >
            <span role="columnheader" className="flex justify-center">
              <button
                type="button"
                aria-label="Select all on page"
                onClick={onToggleAllPage}
                className={cn(
                  "flex items-center justify-center size-4 rounded-[4px] cursor-pointer transition-colors",
                  allOn || someOn
                    ? "bg-[var(--text-1)] border-0"
                    : "bg-transparent border border-white/25 hover:border-white/40"
                )}
              >
                {allOn && (
                  <Check
                    className="size-2.5 text-[var(--bg-app)]"
                    strokeWidth={3.4}
                  />
                )}
                {someOn && (
                  <span className="w-2 h-[2px] rounded-[1px] bg-[var(--bg-app)]" />
                )}
              </button>
            </span>
            <span role="columnheader">Name</span>
            <span role="columnheader">Kind</span>
            <span role="columnheader">Category</span>
            <span role="columnheader">Tags</span>
            <span role="columnheader">Notes</span>
            <span role="columnheader" className="text-right">
              Added
            </span>
          </div>

          {rows.length === 0 ? (
            <div className="py-16 text-center text-[13.5px] text-[var(--text-4)]">
              No bookmarks match the current filters.
            </div>
          ) : (
            rows.map((row) => {
              const isSelected = selectedSet.has(row.id);
              const hasNotes = Boolean(row.notes && row.notes.trim().length > 0);
              const mono = row.title.trim().charAt(0).toUpperCase() || "?";

              return (
                <div
                  key={row.id}
                  role="row"
                  className={cn(
                    "grid grid-cols-[36px_minmax(0,2.1fr)_84px_minmax(0,1.7fr)_minmax(0,1.3fr)_84px_64px] gap-3 items-center min-h-[52px] px-2 py-1.5 border-b border-white/[0.05] transition-colors",
                    isSelected
                      ? "bg-[color-mix(in_srgb,var(--accent)_8%,transparent)]"
                      : "hover:bg-white/[0.03]"
                  )}
                >
                  <span role="cell" className="flex justify-center">
                    <button
                      type="button"
                      aria-label={`Select ${row.title}`}
                      aria-pressed={isSelected}
                      onClick={(e) => onToggleRow(row.id, e.shiftKey)}
                      className={cn(
                        "flex items-center justify-center size-4 rounded-[4px] cursor-pointer transition-colors",
                        isSelected
                          ? "bg-[var(--text-1)] border-0"
                          : "bg-transparent border border-white/25 hover:border-white/40"
                      )}
                    >
                      {isSelected && (
                        <Check
                          className="size-2.5 text-[var(--bg-app)]"
                          strokeWidth={3.4}
                        />
                      )}
                    </button>
                  </span>

                  <span
                    role="cell"
                    className="flex items-center gap-2.5 min-w-0"
                  >
                    <span className="size-[26px] shrink-0 rounded-[7px] bg-[var(--bg-hover)] border border-white/[0.06] flex items-center justify-center text-[11.5px] font-semibold text-[var(--text-soft)]">
                      {mono}
                    </span>
                    <span className="flex flex-col min-w-0">
                      <button
                        type="button"
                        onClick={() => onEditBookmark(row.id)}
                        className="text-left text-[13.5px] font-medium text-[var(--text-1)] hover:text-[var(--accent-text)] truncate cursor-pointer transition-colors"
                      >
                        {row.title}
                      </button>
                      <span className="flex items-center gap-1.5 text-[12px] text-[var(--text-4)] truncate">
                        <span className="truncate">
                          {row.domain || "No URL"}
                        </span>
                        {row.visibility === "pro" && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0 rounded bg-[var(--accent-soft)] text-[var(--accent-text)] text-[10.5px] font-medium">
                            <Lock className="size-2.5" />
                            Pro
                          </span>
                        )}
                      </span>
                    </span>
                  </span>

                  <span
                    role="cell"
                    className="text-[13px] text-[var(--text-2)] truncate"
                  >
                    {row.kindName}
                  </span>

                  <span role="cell" className="min-w-0">
                    {row.categoryPath ? (
                      <span className="flex items-center gap-[7px] text-[13px] text-[var(--text-soft)] min-w-0">
                        <DynamicIcon
                          name={row.topCategoryIcon}
                          className="size-[14px] shrink-0"
                          style={{
                            color: row.topCategoryColor ?? "var(--text-3)",
                          }}
                        />
                        <span className="truncate">{row.categoryPath}</span>
                      </span>
                    ) : (
                      <CategoryCommandPopover
                        categories={categories}
                        placeholder="Set category…"
                        onSelect={(catId) => {
                          void onAssignCategory(row.id, catId);
                        }}
                        trigger={
                          <button
                            type="button"
                            className="inline-flex items-center gap-1.5 h-6 px-2 rounded-[6px] border border-dashed border-[color-mix(in_srgb,var(--warn)_45%,transparent)] text-[12.5px] text-[var(--warn)] hover:bg-[color-mix(in_srgb,var(--warn)_10%,transparent)] transition-colors cursor-pointer"
                          >
                            Set category
                          </button>
                        }
                      />
                    )}
                  </span>

                  <span
                    role="cell"
                    className="flex items-center gap-1 flex-wrap min-w-0"
                  >
                    {row.tags.length > 0 ? (
                      <>
                        {row.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center h-[22px] px-[7px] rounded-[5px] bg-[var(--bg-hover)] text-[12px] text-[var(--text-body)]"
                          >
                            {tag}
                          </span>
                        ))}
                        {row.tags.length > 3 && (
                          <span className="text-[11.5px] text-[var(--text-4)]">
                            +{row.tags.length - 3}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-[12.5px] text-[var(--warn)]">
                        No tags
                      </span>
                    )}
                  </span>

                  <span role="cell">
                    {hasNotes ? (
                      <Check
                        className="size-[14px] text-[var(--success)]"
                        strokeWidth={2.4}
                        aria-label="Has notes"
                      />
                    ) : (
                      <span className="text-[12.5px] text-[var(--warn)]">
                        Missing
                      </span>
                    )}
                  </span>

                  <span
                    role="cell"
                    className="text-[12px] text-[var(--text-4)] text-right"
                  >
                    {formatRelativeAge(row.createdAt)}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between gap-4 text-[12.5px] text-[var(--text-3)]">
          <span>
            Showing {(page - 1) * 50 + 1}–{Math.min(page * 50, totalFiltered)}{" "}
            of {totalFiltered}
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="h-7 px-2.5 text-[12.5px]"
            >
              <ChevronLeft className="size-3.5" />
              Prev
            </Button>
            <span className="px-2 tabular-nums">
              {page} / {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              className="h-7 px-2.5 text-[12.5px]"
            >
              Next
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
