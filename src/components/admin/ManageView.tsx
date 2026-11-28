"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ChevronDown,
  Download,
  Plus,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ManageBulkBar } from "@/components/admin/ManageBulkBar";
import { ManageSuggestions } from "@/components/admin/ManageSuggestions";
import { ManageTable } from "@/components/admin/ManageTable";
import { useQuickAdd } from "@/components/admin/QuickAddProvider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  addTags,
  deleteBookmarks,
  moveBookmarks,
  setKind,
  setVisibility,
} from "@/lib/actions/bookmarks";
import type { ManageData } from "@/lib/queries/manage";
import { cn } from "@/lib/utils";

export type ManageTabView = "all" | "attention" | "recent" | "suggestions";

const PAGE_SIZE = 50;

type ManageViewProps = {
  data: ManageData;
  initialView: ManageTabView;
};

export function ManageView({ data, initialView }: ManageViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const quickAdd = useQuickAdd();

  const viewParam = searchParams.get("view");
  const activeView: ManageTabView =
    viewParam === "attention" ||
    viewParam === "recent" ||
    viewParam === "suggestions" ||
    viewParam === "all"
      ? viewParam
      : initialView;

  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [visibilityFilter, setVisibilityFilter] = useState<string>("all");
  const [page, setPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const lastClickedIdRef = useRef<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [tagsOpen, setTagsOpen] = useState(false);

  const setView = useCallback(
    (next: ManageTabView) => {
      const params = new URLSearchParams(searchParams.toString());
      if (next === "all") {
        params.delete("view");
      } else {
        params.set("view", next);
      }
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      setPage(1);
    },
    [pathname, router, searchParams]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.bookmarks.filter((b) => {
      if (activeView === "attention" && !b.needsAttention) return false;
      if (activeView === "recent" && !b.addedThisWeek) return false;
      if (kindFilter !== "all" && b.kindId !== kindFilter) return false;
      if (categoryFilter === "uncategorized" && b.categoryId !== null)
        return false;
      if (
        categoryFilter !== "all" &&
        categoryFilter !== "uncategorized" &&
        b.categoryId !== categoryFilter
      )
        return false;
      if (tagFilter === "none" && b.tags.length > 0) return false;
      if (tagFilter !== "all" && tagFilter !== "none" && !b.tags.includes(tagFilter))
        return false;
      if (visibilityFilter !== "all" && b.visibility !== visibilityFilter)
        return false;
      if (q) {
        const hay = `${b.title} ${b.url ?? ""} ${b.domain ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    data.bookmarks,
    activeView,
    kindFilter,
    categoryFilter,
    tagFilter,
    visibilityFilter,
    query,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  const validIdSet = useMemo(
    () => new Set(data.bookmarks.map((b) => b.id)),
    [data.bookmarks]
  );
  const activeSelectedIds = useMemo(
    () => selectedIds.filter((id) => validIdSet.has(id)),
    [selectedIds, validIdSet]
  );
  const selectedSet = useMemo(
    () => new Set(activeSelectedIds),
    [activeSelectedIds]
  );

  const handleToggleRow = useCallback(
    (id: string, shiftKey: boolean) => {
      if (shiftKey && lastClickedIdRef.current) {
        const ids = filtered.map((r) => r.id);
        const startIdx = ids.indexOf(lastClickedIdRef.current);
        const endIdx = ids.indexOf(id);
        if (startIdx !== -1 && endIdx !== -1) {
          const [lo, hi] =
            startIdx < endIdx ? [startIdx, endIdx] : [endIdx, startIdx];
          const range = ids.slice(lo, hi + 1);
          setSelectedIds((prev) => Array.from(new Set([...prev, ...range])));
          lastClickedIdRef.current = id;
          return;
        }
      }

      setSelectedIds((prev) =>
        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      );
      lastClickedIdRef.current = id;
    },
    [filtered]
  );

  const handleToggleAllPage = useCallback(() => {
    const pageIds = pageRows.map((r) => r.id);
    const allPageSelected =
      pageIds.length > 0 && pageIds.every((id) => selectedSet.has(id));
    if (allPageSelected) {
      const pageIdSet = new Set(pageIds);
      setSelectedIds((prev) => prev.filter((id) => !pageIdSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  }, [pageRows, selectedSet]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeSelectedIds.length === 0) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === "m") {
        e.preventDefault();
        setTagsOpen(false);
        setMoveOpen((prev) => !prev);
      } else if (key === "t") {
        e.preventDefault();
        setMoveOpen(false);
        setTagsOpen((prev) => !prev);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeSelectedIds.length]);

  const runBulkAction = async (
    action: () => Promise<void>,
    successMsg: string
  ) => {
    setBusy(true);
    try {
      await action();
      toast.success(successMsg);
      setSelectedIds([]);
      setMoveOpen(false);
      setTagsOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update bookmarks"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleAssignSingleCategory = async (
    id: string,
    categoryId: string | null
  ) => {
    setBusy(true);
    try {
      await moveBookmarks([id], categoryId);
      toast.success("Category updated");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update category"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleExportJson = () => {
    const payload = data.bookmarks.map((b) => ({
      id: b.id,
      title: b.title,
      url: b.url,
      kind: b.kindSlug,
      categoryPath: b.categoryPath,
      tags: b.tags,
      visibility: b.visibility,
      notes: b.notes,
      content: b.content,
      createdAt: b.createdAt,
    }));

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `devbin-bookmarks-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${payload.length} bookmarks`);
  };

  const selectedKindLabel =
    kindFilter === "all"
      ? "Kind"
      : data.kinds.find((k) => k.id === kindFilter)?.name ?? "Kind";
  const selectedCategoryLabel =
    categoryFilter === "all"
      ? "Category"
      : categoryFilter === "uncategorized"
        ? "Uncategorized"
        : data.categories.find((c) => c.id === categoryFilter)?.name ??
          "Category";
  const selectedTagLabel =
    tagFilter === "all"
      ? "Tag"
      : tagFilter === "none"
        ? "No tags"
        : tagFilter;
  const selectedVisLabel =
    visibilityFilter === "all"
      ? "Visibility"
      : visibilityFilter === "pro"
        ? "Pro"
        : "Public";

  const hasFilters =
    query.trim() !== "" ||
    kindFilter !== "all" ||
    categoryFilter !== "all" ||
    tagFilter !== "all" ||
    visibilityFilter !== "all";

  const tabs: {
    id: ManageTabView;
    label: string;
    count: number;
    warn?: boolean;
  }[] = [
    { id: "all", label: "All", count: data.counts.all },
    {
      id: "attention",
      label: "Needs attention",
      count: data.counts.attention,
      warn: true,
    },
    { id: "recent", label: "Added this week", count: data.counts.recent },
    {
      id: "suggestions",
      label: "Suggestions",
      count: data.counts.suggestions,
    },
  ];

  return (
    <div className="flex flex-col pb-28">
      <div className="flex items-end gap-3 flex-wrap px-6 md:px-8 pt-8">
        <div className="flex-1 min-w-[260px] flex flex-col gap-1.5">
          <h1 className="text-[24px] font-semibold tracking-[-0.022em] text-[var(--text-1)]">
            Manage bookmarks
          </h1>
          <p className="text-[13.5px] text-[var(--text-3)]">
            Fix categories, tags and notes in bulk. Select rows, then act on all
            of them at once.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportJson}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] border border-white/[0.09] text-[13px] text-[var(--text-soft)] hover:bg-white/[0.05] transition-colors cursor-pointer"
        >
          <Download className="size-3.5" />
          Export JSON
        </button>

        <button
          type="button"
          onClick={() => quickAdd?.openAdd()}
          className="inline-flex items-center gap-1.5 h-8 px-[13px] rounded-[8px] bg-[var(--text-1)] text-[var(--bg-app)] text-[13px] font-medium hover:opacity-90 transition-opacity cursor-pointer"
        >
          <Plus className="size-3.5" strokeWidth={2.4} />
          Add
        </button>
      </div>

      {data.counts.attention > 0 && (
        <div className="flex items-center gap-2.5 flex-wrap mx-6 md:mx-8 mt-5 px-3.5 py-2.5 rounded-[10px] bg-[color-mix(in_srgb,var(--warn)_7%,transparent)] border border-[color-mix(in_srgb,var(--warn)_20%,transparent)] text-[13px] text-[var(--warn-text)]">
          <AlertCircle className="size-[15px] text-[var(--warn)] shrink-0" />
          <span className="flex-1">
            {data.counts.attention} bookmark
            {data.counts.attention === 1 ? " still needs" : "s still need"} a
            category, tags or notes.
          </span>
          <button
            type="button"
            onClick={() => setView("attention")}
            className="h-[26px] px-2.5 rounded-[6px] bg-[color-mix(in_srgb,var(--warn)_16%,transparent)] text-[var(--warn-text)] text-[12.5px] font-medium hover:bg-[color-mix(in_srgb,var(--warn)_24%,transparent)] transition-colors cursor-pointer"
          >
            Review them
          </button>
        </div>
      )}

      <div
        role="tablist"
        aria-label="Views"
        className="flex gap-5 mx-6 md:mx-8 mt-[18px] border-b border-[var(--border)]"
      >
        {tabs.map((tab) => {
          const isSelected = activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setView(tab.id)}
              className={cn(
                "flex items-center gap-[7px] h-[38px] px-0.5 -mb-px border-b-[1.5px] text-[13.5px] transition-colors cursor-pointer",
                isSelected
                  ? "border-[var(--text-1)] text-[var(--text-1)] font-medium"
                  : "border-transparent text-[var(--text-3)] hover:text-[var(--text-2)]"
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  "text-[12px] tabular-nums",
                  tab.warn && tab.count > 0
                    ? "text-[var(--warn)]"
                    : "text-[var(--text-4)]"
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {activeView === "suggestions" ? (
        <ManageSuggestions suggestions={data.suggestions} />
      ) : (
        <>
          <div className="flex items-center gap-1.5 flex-wrap px-6 md:px-8 pt-3.5">
        <label className="flex items-center gap-2 h-[30px] w-[240px] max-w-full px-2.5 rounded-[8px] bg-[var(--bg-raised)] border border-[var(--border)] text-[var(--text-4)] focus-within:border-white/20">
          <Search className="size-[13px] shrink-0" />
          <input
            type="text"
            aria-label="Filter bookmarks"
            placeholder="Filter by name or URL"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            className="flex-1 min-w-0 bg-transparent border-0 outline-none text-[13px] text-[var(--text-1)] placeholder:text-[var(--text-4)]"
          />
        </label>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                className={cn(
                  "flex items-center gap-1.5 h-[30px] px-2.5 rounded-[8px] text-[12.5px] transition-colors cursor-pointer",
                  kindFilter !== "all"
                    ? "border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent-text)]"
                    : "border border-dashed border-white/[0.13] text-[var(--text-2)] hover:bg-white/[0.05]"
                )}
              >
                <span>{selectedKindLabel}</span>
                <ChevronDown className="size-3 opacity-70" />
              </button>
            }
          />
          <DropdownMenuContent align="start" className="min-w-[160px]">
            <DropdownMenuItem
              onClick={() => {
                setKindFilter("all");
                setPage(1);
              }}
            >
              All kinds
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {data.kinds.map((k) => (
              <DropdownMenuItem
                key={k.id}
                onClick={() => {
                  setKindFilter(k.id);
                  setPage(1);
                }}
              >
                {k.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                className={cn(
                  "flex items-center gap-1.5 h-[30px] px-2.5 rounded-[8px] text-[12.5px] transition-colors cursor-pointer",
                  categoryFilter !== "all"
                    ? "border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent-text)]"
                    : "border border-dashed border-white/[0.13] text-[var(--text-2)] hover:bg-white/[0.05]"
                )}
              >
                <span className="max-w-[140px] truncate">
                  {selectedCategoryLabel}
                </span>
                <ChevronDown className="size-3 opacity-70" />
              </button>
            }
          />
          <DropdownMenuContent
            align="start"
            className="min-w-[220px] max-h-[300px] overflow-y-auto"
          >
            <DropdownMenuItem
              onClick={() => {
                setCategoryFilter("all");
                setPage(1);
              }}
            >
              All categories
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                setCategoryFilter("uncategorized");
                setPage(1);
              }}
            >
              Uncategorized
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {data.categories.map((c) => (
              <DropdownMenuItem
                key={c.id}
                onClick={() => {
                  setCategoryFilter(c.id);
                  setPage(1);
                }}
              >
                <span className="truncate">{c.path}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                className={cn(
                  "flex items-center gap-1.5 h-[30px] px-2.5 rounded-[8px] text-[12.5px] transition-colors cursor-pointer",
                  tagFilter !== "all"
                    ? "border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent-text)]"
                    : "border border-dashed border-white/[0.13] text-[var(--text-2)] hover:bg-white/[0.05]"
                )}
              >
                <span>{selectedTagLabel}</span>
                <ChevronDown className="size-3 opacity-70" />
              </button>
            }
          />
          <DropdownMenuContent
            align="start"
            className="min-w-[180px] max-h-[300px] overflow-y-auto"
          >
            <DropdownMenuItem
              onClick={() => {
                setTagFilter("all");
                setPage(1);
              }}
            >
              All tags
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                setTagFilter("none");
                setPage(1);
              }}
            >
              No tags
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {data.tags.map((t) => (
              <DropdownMenuItem
                key={t.id}
                onClick={() => {
                  setTagFilter(t.slug);
                  setPage(1);
                }}
              >
                <span className="flex-1 truncate">{t.slug}</span>
                <span className="ml-2 text-[11px] text-[var(--text-4)]">
                  {t.count}
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                className={cn(
                  "flex items-center gap-1.5 h-[30px] px-2.5 rounded-[8px] text-[12.5px] transition-colors cursor-pointer",
                  visibilityFilter !== "all"
                    ? "border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent-text)]"
                    : "border border-dashed border-white/[0.13] text-[var(--text-2)] hover:bg-white/[0.05]"
                )}
              >
                <span>{selectedVisLabel}</span>
                <ChevronDown className="size-3 opacity-70" />
              </button>
            }
          />
          <DropdownMenuContent align="start" className="min-w-[140px]">
            <DropdownMenuItem
              onClick={() => {
                setVisibilityFilter("all");
                setPage(1);
              }}
            >
              All
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => {
                setVisibilityFilter("public");
                setPage(1);
              }}
            >
              Public
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                setVisibilityFilter("pro");
                setPage(1);
              }}
            >
              Pro
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setKindFilter("all");
              setCategoryFilter("all");
              setTagFilter("all");
              setVisibilityFilter("all");
              setPage(1);
            }}
            className="inline-flex items-center gap-1 h-[30px] px-2 text-[12px] text-[var(--text-3)] hover:text-[var(--text-1)] cursor-pointer"
          >
            <X className="size-3" />
            Clear
          </button>
        )}

        <span className="flex-1" />
        <span className="text-[12.5px] text-[var(--text-4)] tabular-nums">
          {filtered.length} {filtered.length === 1 ? "row" : "rows"}
        </span>
      </div>

      <ManageTable
        rows={pageRows}
        categories={data.categories}
        selectedSet={selectedSet}
        page={safePage}
        totalPages={totalPages}
        totalFiltered={filtered.length}
        onPageChange={setPage}
        onToggleRow={handleToggleRow}
        onToggleAllPage={handleToggleAllPage}
        onEditBookmark={(id) => {
          void quickAdd?.openEditById(id);
        }}
        onAssignCategory={handleAssignSingleCategory}
      />

      <ManageBulkBar
        selectedCount={activeSelectedIds.length}
        categories={data.categories}
        kinds={data.kinds}
        allTags={data.tags}
        recentTagSlugs={data.recentTagSlugs}
        busy={busy}
        moveOpen={moveOpen}
        onMoveOpenChange={setMoveOpen}
        tagsOpen={tagsOpen}
        onTagsOpenChange={setTagsOpen}
        onClearSelection={() => setSelectedIds([])}
        onMove={(categoryId) =>
          runBulkAction(
            () => moveBookmarks(activeSelectedIds, categoryId),
            `Moved ${activeSelectedIds.length} bookmark${activeSelectedIds.length === 1 ? "" : "s"}`
          )
        }
        onAddTags={(tagSlugs) =>
          runBulkAction(
            () => addTags(activeSelectedIds, tagSlugs),
            `Added tags to ${activeSelectedIds.length} bookmark${activeSelectedIds.length === 1 ? "" : "s"}`
          )
        }
        onSetKind={(kindId) =>
          runBulkAction(
            () => setKind(activeSelectedIds, kindId),
            `Updated kind for ${activeSelectedIds.length} bookmark${activeSelectedIds.length === 1 ? "" : "s"}`
          )
        }
        onSetVisibility={(vis) =>
          runBulkAction(
            () => setVisibility(activeSelectedIds, vis),
            `Set visibility to ${vis} for ${activeSelectedIds.length} bookmark${activeSelectedIds.length === 1 ? "" : "s"}`
          )
        }
        onDelete={() =>
          runBulkAction(
            () => deleteBookmarks(activeSelectedIds),
            `Deleted ${activeSelectedIds.length} bookmark${activeSelectedIds.length === 1 ? "" : "s"}`
          )
        }
      />
        </>
      )}
    </div>
  );
}
