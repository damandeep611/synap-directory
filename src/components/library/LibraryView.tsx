"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  ChevronDown,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  X,
} from "lucide-react";
import { useQuickAdd } from "@/components/admin/QuickAddProvider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type {
  BookmarkItem,
  BookmarkSort,
  CategoryInfo,
  CategoryOption,
  CategoryTab,
  TagCount,
} from "@/lib/queries/bookmarks";
import { BookmarkCard } from "./BookmarkCard";
import { BookmarkList } from "./BookmarkList";
import { DetailModal } from "./DetailModal";

const SORT_LABELS: Record<BookmarkSort, string> = {
  newest: "Newest",
  oldest: "Oldest",
  name: "Name",
  "most-used": "Most used",
};

type LibraryViewProps = {
  title: string;
  subtitle: string;
  category?: CategoryInfo | null;
  tabs?: CategoryTab[];
  items: BookmarkItem[];
  availableTags: TagCount[];
  allCategories: CategoryOption[];
  isAdmin: boolean;
  activeSort: BookmarkSort;
  activeView: "grid" | "list";
  activeTags: string[];
  activeQuery: string;
  activeDetailId: string | null;
};

export function LibraryView({
  title,
  subtitle,
  category,
  tabs = [],
  items,
  availableTags,
  allCategories,
  isAdmin,
  activeSort,
  activeView,
  activeTags,
  activeQuery,
  activeDetailId,
}: LibraryViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const quickAdd = useQuickAdd();

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [searchValue, setSearchValue] = useState(activeQuery);
  const [filterOpen, setFilterOpen] = useState(false);

  useEffect(() => {
    setSearchValue(activeQuery);
  }, [activeQuery]);

  // Global "/" shortcut to focus in-page search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/") return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const updateParams = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === "") {
        params.delete(k);
      } else {
        params.set(k, v);
      }
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const toggleTag = (slug: string) => {
    const next = activeTags.includes(slug)
      ? activeTags.filter((t) => t !== slug)
      : [...activeTags, slug];
    updateParams({ tags: next.length > 0 ? next.join(",") : null });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParams({ q: searchValue.trim() || null });
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="flex flex-col min-h-full">
      {/* Top bar */}
      <div className="flex items-center gap-3 min-h-[52px] px-5 py-2 border-b border-white/[0.05] flex-wrap">
        <nav
          aria-label="Breadcrumb"
          className="flex-1 flex items-center gap-2 text-[13.5px] text-[var(--text-4)] min-w-0"
        >
          <Link
            href="/library"
            className="text-[var(--text-3)] hover:text-[var(--text-1)] no-underline transition-colors"
          >
            Library
          </Link>
          {category && (
            <>
              {category.ancestors.map((anc) => (
                <span key={anc.id} className="flex items-center gap-2 min-w-0">
                  <span aria-hidden="true">/</span>
                  <Link
                    href={`/c/${anc.path}`}
                    className="text-[var(--text-3)] hover:text-[var(--text-1)] no-underline truncate transition-colors"
                  >
                    {anc.name}
                  </Link>
                </span>
              ))}
              <span aria-hidden="true">/</span>
              <span className="text-[var(--text-1)] truncate">
                {category.name}
              </span>
            </>
          )}
        </nav>

        <form
          onSubmit={handleSearchSubmit}
          className="flex items-center gap-2 h-[30px] w-60 max-w-full pl-2.5 pr-1.5 bg-white/[0.035] border border-white/[0.06] rounded-[8px] text-[var(--text-4)] focus-within:border-[rgba(139,140,248,0.55)]"
        >
          <Search size={13} strokeWidth={1.9} className="shrink-0" />
          <input
            ref={searchInputRef}
            type="search"
            value={searchValue}
            onChange={(e) => {
              setSearchValue(e.target.value);
              if (e.target.value === "" && activeQuery !== "") {
                updateParams({ q: null });
              }
            }}
            aria-label={`Search in ${title}`}
            placeholder={`Search in ${title}`}
            className="flex-1 min-w-0 bg-transparent border-0 outline-none focus-visible:shadow-none text-[var(--text-1)] placeholder:text-[var(--text-4)] text-[13px]"
          />
          <kbd className="font-mono text-[10.5px] text-[var(--text-3)] px-[5px] rounded-[4px] border border-white/[0.08]">
            /
          </kbd>
        </form>

        {isAdmin && (
          <button
            type="button"
            onClick={() =>
              quickAdd?.openAdd({ defaultCategoryId: category?.id ?? null })
            }
            className="flex items-center gap-1.5 h-[30px] px-3 rounded-[8px] bg-[var(--text-1)] text-[var(--bg-app)] text-[13px] font-medium hover:opacity-90 transition-opacity cursor-pointer"
          >
            <Plus size={13} strokeWidth={2.4} />
            Add
          </button>
        )}
      </div>

      {/* Header */}
      <div className="px-6 sm:px-8 pt-7 sm:pt-8 flex flex-col gap-1.5">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="m-0 text-[24px] font-semibold tracking-[-0.022em] text-[var(--text-1)]">
            {title}
          </h1>
          {isAdmin && category && (
            <Link
              href={`/taxonomy?category=${category.id}`}
              className="flex items-center gap-1.5 h-7 px-2.5 border border-white/[0.09] rounded-[7px] text-[var(--text-2)] hover:bg-white/[0.04] hover:text-[var(--text-1)] text-[12.5px] no-underline transition-colors"
            >
              <Pencil size={12} strokeWidth={2} />
              Edit category
            </Link>
          )}
        </div>
        {subtitle && (
          <p className="m-0 text-[13.5px] text-[var(--text-3)]">{subtitle}</p>
        )}
      </div>

      {/* Subcategory tabs */}
      {tabs.length > 0 && (
        <div
          role="tablist"
          aria-label="Subcategories"
          className="flex gap-5 mx-6 sm:mx-8 mt-5 border-b border-white/[0.06] overflow-x-auto no-scrollbar"
        >
          {tabs.map((tab) => {
            const isSelected = category?.path === tab.path;
            return (
              <Link
                key={tab.id}
                role="tab"
                aria-selected={isSelected}
                href={`/c/${tab.path}`}
                className={`flex items-center gap-1.5 h-9 px-0.5 text-[13.5px] whitespace-nowrap no-underline border-b-2 -mb-px transition-colors ${
                  isSelected
                    ? "border-[var(--text-1)] text-[var(--text-1)] font-medium"
                    : "border-transparent text-[var(--text-3)] hover:text-[var(--text-1)]"
                }`}
              >
                <span>{tab.name}</span>
                <span className="text-[12px] text-[var(--text-4)]">
                  {tab.count}
                </span>
              </Link>
            );
          })}

          {isAdmin && category && (
            <Link
              href={`/taxonomy?parent=${category.id}`}
              className="flex items-center gap-1.5 h-9 px-0.5 text-[var(--text-4)] hover:text-[var(--text-2)] text-[13px] whitespace-nowrap no-underline transition-colors"
            >
              <Plus size={12} strokeWidth={2.2} />
              Subcategory
            </Link>
          )}
        </div>
      )}

      {/* Toolbar */}
      <div className="flex items-center gap-1.5 flex-wrap px-6 sm:px-8 pt-3.5">
        <Popover open={filterOpen} onOpenChange={setFilterOpen}>
          <PopoverTrigger
            type="button"
            className="flex items-center gap-1.5 h-7 px-2.5 bg-transparent border border-dashed border-white/[0.12] rounded-[7px] text-[var(--text-2)] hover:bg-white/[0.04] text-[12.5px] cursor-pointer transition-colors"
          >
            <Plus size={12} strokeWidth={2.2} />
            Filter
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="w-[220px] p-1.5 bg-[var(--bg-popover)] border-white/[0.09] rounded-[11px] shadow-[0_16px_40px_-12px_rgba(0,0,0,0.7)] max-h-72 overflow-y-auto"
          >
            <div className="px-2 py-1.5 text-[11.5px] text-[var(--text-4)]">
              Tag
            </div>
            {availableTags.length === 0 ? (
              <div className="px-2 py-2 text-[12.5px] text-[var(--text-4)]">
                No tags in this view
              </div>
            ) : (
              availableTags.map((tag) => {
                const on = activeTags.includes(tag.slug);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleTag(tag.slug)}
                    className="w-full flex items-center gap-2.5 h-[30px] px-2 rounded-[7px] text-[var(--text-soft)] hover:bg-white/[0.04] text-[13px] text-left cursor-pointer transition-colors"
                  >
                    <span
                      className={`w-3.5 h-3.5 rounded-[4px] flex items-center justify-center border ${
                        on
                          ? "bg-[var(--text-1)] border-[var(--text-1)] text-[var(--bg-app)]"
                          : "border-white/20"
                      }`}
                    >
                      {on && <Check size={10} strokeWidth={3.2} />}
                    </span>
                    <span className="flex-1 truncate">{tag.name}</span>
                    <span className="text-[12px] text-[var(--text-4)]">
                      {tag.count}
                    </span>
                  </button>
                );
              })
            )}
          </PopoverContent>
        </Popover>

        {activeTags.map((slug) => (
          <span
            key={slug}
            className="inline-flex items-center h-7 rounded-[7px] bg-[var(--bg-hover)] border border-[var(--border)] text-[12.5px] overflow-hidden"
          >
            <span className="px-2 text-[var(--text-3)] border-r border-white/[0.06]">
              tag
            </span>
            <span className="px-2 text-[var(--text-1)]">{slug}</span>
            <button
              type="button"
              onClick={() => toggleTag(slug)}
              aria-label={`Remove ${slug} filter`}
              className="h-7 w-[26px] flex items-center justify-center border-l border-white/[0.06] text-[var(--text-3)] hover:text-[var(--text-1)] cursor-pointer transition-colors"
            >
              <X size={11} strokeWidth={2.4} />
            </button>
          </span>
        ))}

        <span className="flex-1" />

        <span className="text-[12.5px] text-[var(--text-4)] mr-1.5">
          {items.length} {items.length === 1 ? "item" : "items"}
        </span>

        <DropdownMenu>
          <DropdownMenuTrigger
            type="button"
            className="flex items-center gap-1.5 h-7 px-2 rounded-[7px] text-[var(--text-2)] hover:bg-white/[0.04] text-[12.5px] cursor-pointer transition-colors"
          >
            {SORT_LABELS[activeSort]}
            <ChevronDown size={12} strokeWidth={2.2} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-36">
            {(Object.keys(SORT_LABELS) as BookmarkSort[]).map((key) => (
              <DropdownMenuItem
                key={key}
                onClick={() =>
                  updateParams({ sort: key === "newest" ? null : key })
                }
                className="cursor-pointer justify-between"
              >
                {SORT_LABELS[key]}
                {activeSort === key && <Check size={13} />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <div
          role="group"
          aria-label="View"
          className="flex p-0.5 bg-white/[0.035] border border-white/[0.06] rounded-[8px]"
        >
          <button
            type="button"
            aria-label="Grid view"
            aria-pressed={activeView === "grid"}
            onClick={() => updateParams({ view: null })}
            className={`w-7 h-6 flex items-center justify-center rounded-[6px] cursor-pointer transition-colors ${
              activeView === "grid"
                ? "bg-[var(--bg-hover)] text-[var(--text-1)]"
                : "text-[var(--text-4)] hover:text-[var(--text-2)]"
            }`}
          >
            <LayoutGrid size={13} strokeWidth={1.9} />
          </button>
          <button
            type="button"
            aria-label="List view"
            aria-pressed={activeView === "list"}
            onClick={() => updateParams({ view: "list" })}
            className={`w-7 h-6 flex items-center justify-center rounded-[6px] cursor-pointer transition-colors ${
              activeView === "list"
                ? "bg-[var(--bg-hover)] text-[var(--text-1)]"
                : "text-[var(--text-4)] hover:text-[var(--text-2)]"
            }`}
          >
            <List size={13} strokeWidth={1.9} />
          </button>
        </div>
      </div>

      {/* Content */}
      {items.length === 0 ? (
        <div className="px-8 py-16 text-center flex flex-col items-center gap-3">
          <p className="m-0 text-[14px] text-[var(--text-3)]">
            {category && activeTags.length === 0 && !activeQuery
              ? `Nothing saved in ${category.name} yet.`
              : "No bookmarks match this view."}
          </p>
          {isAdmin &&
            quickAdd &&
            category &&
            activeTags.length === 0 &&
            !activeQuery && (
              <button
                type="button"
                onClick={() => quickAdd.openAdd()}
                className="h-8 px-3 rounded-[8px] bg-[var(--text-1)] text-[var(--bg-app)] text-[13px] font-medium hover:opacity-90 transition-opacity cursor-pointer"
              >
                Add bookmark
              </button>
            )}
        </div>
      ) : activeView === "list" ? (
        <BookmarkList
          items={items}
          isAdmin={isAdmin}
          onOpenDetail={(id) => updateParams({ b: id })}
        />
      ) : (
        <div className="px-6 sm:px-8 pt-5 pb-12 grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-x-5 gap-y-7">
          {items.map((item) => (
            <BookmarkCard
              key={item.id}
              bookmark={item}
              isAdmin={isAdmin}
              categories={allCategories}
              selected={selectedIds.has(item.id)}
              onToggleSelect={toggleSelect}
              onOpenDetail={(id) => updateParams({ b: id })}
            />
          ))}
        </div>
      )}

      {/* Detail modal */}
      <DetailModal
        items={items}
        activeId={activeDetailId}
        isAdmin={isAdmin}
        onClose={() => updateParams({ b: null })}
        onSelectId={(id) => updateParams({ b: id })}
      />
    </div>
  );
}
