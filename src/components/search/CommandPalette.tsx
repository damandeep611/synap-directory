"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { Command as CommandPrimitive } from "cmdk";
import {
  Folder,
  ListFilter,
  LogIn,
  LogOut,
  Network,
  Plus,
  Search,
  Send,
  Sparkles,
  Terminal,
} from "lucide-react";
import { useQuickAdd } from "@/components/admin/QuickAddProvider";
import { DynamicIcon } from "@/components/shell/DynamicIcon";
import {
  Command,
  CommandDialog,
  CommandGroup,
  CommandList,
} from "@/components/ui/command";
import type {
  QuickSearchBookmark,
  QuickSearchCategory,
  QuickSearchResult,
} from "@/lib/queries/search";
import type { Viewer } from "@/lib/viewer";
import { authClient } from "@/utils/auth-client";

const RECENT_STORAGE_KEY = "devbin:palette-recent";
const MAX_RECENT = 5;

type RecentItem = {
  kind: "bookmark" | "prompt";
  id: string;
  title: string;
  url: string | null;
  visibility: "public" | "pro";
  kindName: string;
  categoryBreadcrumb: string | null;
  categoryIcon: string | null;
  categoryColor: string | null;
  categoryName: string | null;
};

const EMPTY_RECENT: RecentItem[] = [];
const recentListeners = new Set<() => void>();
let cachedRecentRaw: string | null = null;
let cachedRecentParsed: RecentItem[] = EMPTY_RECENT;

function subscribeRecent(cb: () => void) {
  recentListeners.add(cb);
  return () => recentListeners.delete(cb);
}

function getRecentSnapshot(): RecentItem[] {
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (raw === cachedRecentRaw) return cachedRecentParsed;
    cachedRecentRaw = raw;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        cachedRecentParsed = parsed as RecentItem[];
        return cachedRecentParsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  cachedRecentParsed = EMPTY_RECENT;
  return cachedRecentParsed;
}

function getRecentServerSnapshot(): RecentItem[] {
  return EMPTY_RECENT;
}

function pushRecentItem(item: RecentItem) {
  try {
    const current = getRecentSnapshot().filter(
      (r) => !(r.kind === item.kind && r.id === item.id)
    );
    const next = [item, ...current].slice(0, MAX_RECENT);
    const raw = JSON.stringify(next);
    cachedRecentRaw = raw;
    cachedRecentParsed = next;
    window.localStorage.setItem(RECENT_STORAGE_KEY, raw);
  } catch {
    // ignore storage errors
  }
  for (const cb of recentListeners) cb();
}

function HighlightedLabel({ label, query }: { label: string; query: string }) {
  const q = query.trim().toLowerCase();
  if (!q) {
    return <span className="truncate">{label}</span>;
  }
  const idx = label.toLowerCase().indexOf(q);
  if (idx < 0) {
    return <span className="truncate">{label}</span>;
  }
  const pre = label.slice(0, idx);
  const match = label.slice(idx, idx + q.length);
  const post = label.slice(idx + q.length);
  return (
    <span className="truncate">
      {pre}
      <span className="text-white font-semibold">{match}</span>
      {post}
    </span>
  );
}

function colorTintStyle(color: string | null) {
  if (!color) return undefined;
  return {
    color,
    backgroundColor: `color-mix(in srgb, ${color} 11%, transparent)`,
  };
}

type ActionDef = {
  id: string;
  label: string;
  kbd?: string;
  adminOnly?: boolean;
  icon:
    | "plus"
    | "folder"
    | "list"
    | "tree"
    | "prompt"
    | "suggest"
    | "login"
    | "logout";
  run: () => void;
};

type CommandPaletteProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  viewer: Viewer;
};

const ITEM_CLASS =
  "group/row flex items-center gap-3 h-[44px] px-2.5 rounded-[9px] cursor-pointer outline-none select-none transition-colors duration-100 data-[selected=true]:bg-white/[0.075] data-[selected=true]:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05)] hover:bg-white/[0.045]";

export function CommandPalette({
  open,
  onOpenChange,
  viewer,
}: CommandPaletteProps) {
  const router = useRouter();
  const pathname = usePathname();
  const quickAdd = useQuickAdd();

  const [query, setQuery] = useState("");
  const [selectedValue, setSelectedValue] = useState("");
  const [results, setResults] = useState<QuickSearchResult>({
    bookmarks: [],
    categories: [],
    prompts: [],
  });
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const recentStored = useSyncExternalStore(
    subscribeRecent,
    getRecentSnapshot,
    getRecentServerSnapshot
  );

  const recentItems = useMemo(
    () =>
      recentStored.filter((r) =>
        viewer.canSeePro ? true : r.visibility === "public"
      ),
    [recentStored, viewer.canSeePro]
  );

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (!next) {
        setQuery("");
        setResults({ bookmarks: [], categories: [], prompts: [] });
        setLoading(false);
        abortRef.current?.abort();
      }
      onOpenChange(next);
    },
    [onOpenChange]
  );

  const trimmed = query.trim();
  const isActionMode = trimmed.startsWith(">");
  const actionQuery = isActionMode ? trimmed.slice(1).trim().toLowerCase() : "";

  // Debounced quick search
  useEffect(() => {
    if (!open || isActionMode || !trimmed) {
      abortRef.current?.abort();
      setLoading(false);
      if (!trimmed) {
        setResults({ bookmarks: [], categories: [], prompts: [] });
      }
      return;
    }

    const timer = window.setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}&mode=quick`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = (await res.json()) as QuickSearchResult;
        if (!controller.signal.aborted) {
          setResults(data);
        }
      } catch {
        // ignore abort or transient network errors
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 150);

    return () => window.clearTimeout(timer);
  }, [open, isActionMode, trimmed]);

  const allActions = useMemo<ActionDef[]>(() => {
    const list: ActionDef[] = [
      {
        id: "add-bookmark",
        label: "Add bookmark",
        kbd: "N",
        adminOnly: true,
        icon: "plus",
        run: () => {
          handleOpenChange(false);
          quickAdd?.openAdd();
        },
      },
      {
        id: "new-category",
        label: "New category",
        adminOnly: true,
        icon: "folder",
        run: () => {
          handleOpenChange(false);
          router.push("/taxonomy");
        },
      },
      {
        id: "manage-bookmarks",
        label: "Manage bookmarks",
        adminOnly: true,
        icon: "list",
        run: () => {
          handleOpenChange(false);
          router.push("/manage");
        },
      },
      {
        id: "open-taxonomy",
        label: "Open taxonomy",
        adminOnly: true,
        icon: "tree",
        run: () => {
          handleOpenChange(false);
          router.push("/taxonomy");
        },
      },
      {
        id: "go-prompts",
        label: "Go to Prompts",
        icon: "prompt",
        run: () => {
          handleOpenChange(false);
          router.push("/prompts");
        },
      },
      {
        id: "suggest-link",
        label: "Suggest a link",
        icon: "suggest",
        run: () => {
          handleOpenChange(false);
          router.push("/suggest");
        },
      },
    ];

    if (viewer.role === "visitor") {
      list.push({
        id: "sign-in",
        label: "Sign in",
        icon: "login",
        run: () => {
          handleOpenChange(false);
          router.push("/login");
        },
      });
    } else {
      list.push({
        id: "sign-out",
        label: "Sign out",
        icon: "logout",
        run: async () => {
          handleOpenChange(false);
          await authClient.signOut();
          router.refresh();
        },
      });
    }

    return list.filter((a) => !a.adminOnly || viewer.isAdmin);
  }, [handleOpenChange, quickAdd, router, viewer.isAdmin, viewer.role]);

  const visibleActions = useMemo(() => {
    if (isActionMode) {
      return allActions.filter((a) =>
        !actionQuery ? true : a.label.toLowerCase().includes(actionQuery)
      );
    }
    if (!trimmed) {
      return allActions.slice(0, 4);
    }
    return [];
  }, [allActions, isActionMode, actionQuery, trimmed]);

  const openBookmarkDetail = useCallback(
    (b: {
      id: string;
      title: string;
      url: string | null;
      visibility: "public" | "pro";
      kindName: string;
      categoryBreadcrumb: string | null;
      categoryIcon: string | null;
      categoryColor: string | null;
    }) => {
      pushRecentItem({
        kind: "bookmark",
        id: b.id,
        title: b.title,
        url: b.url,
        visibility: b.visibility,
        kindName: b.kindName,
        categoryBreadcrumb: b.categoryBreadcrumb,
        categoryIcon: b.categoryIcon,
        categoryColor: b.categoryColor,
        categoryName: null,
      });
      handleOpenChange(false);
      if (pathname === "/library" || pathname.startsWith("/c/")) {
        router.push(`${pathname}?b=${encodeURIComponent(b.id)}`);
      } else {
        router.push(`/library?b=${encodeURIComponent(b.id)}`);
      }
    },
    [handleOpenChange, pathname, router]
  );

  const openBookmarkSite = useCallback(
    (b: {
      id: string;
      title: string;
      url: string | null;
      visibility: "public" | "pro";
      kindName: string;
      categoryBreadcrumb: string | null;
      categoryIcon: string | null;
      categoryColor: string | null;
    }) => {
      if (!b.url) return;
      pushRecentItem({
        kind: "bookmark",
        id: b.id,
        title: b.title,
        url: b.url,
        visibility: b.visibility,
        kindName: b.kindName,
        categoryBreadcrumb: b.categoryBreadcrumb,
        categoryIcon: b.categoryIcon,
        categoryColor: b.categoryColor,
        categoryName: null,
      });
      try {
        navigator.sendBeacon(`/api/bookmarks/${b.id}/click`);
      } catch {
        // ignore beacon errors
      }
      window.open(b.url, "_blank", "noopener,noreferrer");
      handleOpenChange(false);
    },
    [handleOpenChange]
  );

  const openCategory = useCallback(
    (c: QuickSearchCategory) => {
      handleOpenChange(false);
      router.push(`/c/${c.path}`);
    },
    [handleOpenChange, router]
  );

  const openPrompt = useCallback(
    (p: {
      id: string;
      title: string;
      visibility: "public" | "pro";
      kindName: string;
      categoryName: string | null;
    }) => {
      pushRecentItem({
        kind: "prompt",
        id: p.id,
        title: p.title,
        url: null,
        visibility: p.visibility,
        kindName: p.kindName,
        categoryBreadcrumb: null,
        categoryIcon: null,
        categoryColor: null,
        categoryName: p.categoryName,
      });
      handleOpenChange(false);
      router.push(`/prompts?p=${encodeURIComponent(p.id)}`);
    },
    [handleOpenChange, router]
  );

  const goAskAi = useCallback(() => {
    if (!trimmed || isActionMode) return;
    handleOpenChange(false);
    router.push(`/?q=${encodeURIComponent(trimmed)}`);
  }, [handleOpenChange, isActionMode, router, trimmed]);

  const handleCommandKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Tab" && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (trimmed && !isActionMode) {
          e.preventDefault();
          goAskAi();
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        if (!selectedValue) return;
        let targetBookmark:
          | QuickSearchBookmark
          | RecentItem
          | undefined;

        if (selectedValue.startsWith("bookmark:")) {
          const id = selectedValue.slice("bookmark:".length);
          targetBookmark = results.bookmarks.find((b) => b.id === id);
        } else if (selectedValue.startsWith("recent-bookmark:")) {
          const id = selectedValue.slice("recent-bookmark:".length);
          targetBookmark = recentItems.find(
            (r) => r.kind === "bookmark" && r.id === id
          );
        }

        if (targetBookmark?.url) {
          e.preventDefault();
          openBookmarkSite(targetBookmark);
        }
      }
    },
    [
      goAskAi,
      isActionMode,
      openBookmarkSite,
      recentItems,
      results.bookmarks,
      selectedValue,
      trimmed,
    ]
  );

  function renderActionIcon(icon: ActionDef["icon"]) {
    switch (icon) {
      case "plus":
        return <Plus size={15} strokeWidth={1.8} />;
      case "folder":
        return <Folder size={15} strokeWidth={1.8} />;
      case "list":
        return <ListFilter size={15} strokeWidth={1.8} />;
      case "tree":
        return <Network size={15} strokeWidth={1.8} />;
      case "prompt":
        return <Terminal size={15} strokeWidth={1.8} />;
      case "suggest":
        return <Send size={15} strokeWidth={1.8} />;
      case "login":
        return <LogIn size={15} strokeWidth={1.8} />;
      case "logout":
        return <LogOut size={15} strokeWidth={1.8} />;
    }
  }

  const showEmptySearch =
    !isActionMode &&
    Boolean(trimmed) &&
    !loading &&
    results.bookmarks.length === 0 &&
    results.categories.length === 0 &&
    results.prompts.length === 0;

  return (
    <CommandDialog
      open={open}
      onOpenChange={handleOpenChange}
      title="Command palette"
      description="Search bookmarks, categories, prompts, or run an action."
      className="top-[96px] max-w-[640px]! w-[calc(100%-32px)] rounded-[16px]! bg-[var(--bg-dialog)] border border-white/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_40px_100px_-24px_rgba(0,0,0,0.9)]"
    >
      <Command
        shouldFilter={false}
        value={selectedValue}
        onValueChange={setSelectedValue}
        onKeyDown={handleCommandKeyDown}
        className="bg-transparent p-0 rounded-none!"
      >
        {/* Input bar */}
        <div className="flex items-center gap-3 px-4 h-[56px] border-b border-[var(--border)]">
          <Search
            size={17}
            strokeWidth={1.9}
            className="shrink-0 text-[var(--text-3)]"
            aria-hidden="true"
          />
          <CommandPrimitive.Input
            value={query}
            onValueChange={setQuery}
            placeholder="Search bookmarks, categories, prompts… or type > for actions"
            className="flex-1 min-w-0 bg-transparent border-0 outline-none text-[var(--text-1)] placeholder:text-[var(--text-4)] text-[15.5px]"
          />
          <kbd className="font-mono text-[10.5px] text-[var(--text-3)] px-1.5 py-0.5 rounded-[5px] bg-[var(--bg-chip)]">
            esc
          </kbd>
        </div>

        {/* Results */}
        <CommandList className="max-h-[470px] p-1.5">
          {/* Empty input: Recent + Actions */}
          {!trimmed && (
            <>
              {recentItems.length > 0 && (
                <CommandGroup
                  heading="Recent"
                  className="p-0 pb-1 **:[[cmdk-group-heading]]:px-2.5 **:[[cmdk-group-heading]]:pt-2.5 **:[[cmdk-group-heading]]:pb-1.5 **:[[cmdk-group-heading]]:text-[12px] **:[[cmdk-group-heading]]:font-medium **:[[cmdk-group-heading]]:text-[var(--text-4)]"
                >
                  {recentItems.map((item) => {
                    const value =
                      item.kind === "prompt"
                        ? `recent-prompt:${item.id}`
                        : `recent-bookmark:${item.id}`;
                    const meta =
                      item.kind === "prompt"
                        ? [item.kindName, item.categoryName]
                            .filter(Boolean)
                            .join(" · ")
                        : [item.kindName, item.categoryBreadcrumb]
                            .filter(Boolean)
                            .join(" · ");

                    return (
                      <CommandPrimitive.Item
                        key={value}
                        value={value}
                        onSelect={() =>
                          item.kind === "prompt"
                            ? openPrompt(item)
                            : openBookmarkDetail(item)
                        }
                        className={ITEM_CLASS}
                      >
                        {item.kind === "prompt" ? (
                          <span
                            className="w-7 h-7 shrink-0 rounded-[8px] flex items-center justify-center"
                            style={colorTintStyle("var(--cat-prompt)")}
                          >
                            <Terminal size={15} strokeWidth={1.8} />
                          </span>
                        ) : (
                          <span
                            className="w-7 h-7 shrink-0 rounded-[8px] flex items-center justify-center bg-[var(--bg-chip)] text-[var(--text-3)]"
                            style={colorTintStyle(item.categoryColor)}
                          >
                            <DynamicIcon
                              name={item.categoryIcon}
                              size={15}
                              strokeWidth={1.8}
                            />
                          </span>
                        )}
                        <span className="flex-1 min-w-0 flex items-baseline gap-2.5">
                          <span className="text-[14px] text-[var(--text-nav)] truncate">
                            {item.title}
                          </span>
                          {meta && (
                            <span className="text-[12.5px] text-[var(--text-4)] truncate">
                              {meta}
                            </span>
                          )}
                        </span>
                        <span className="font-mono text-[12px] text-[var(--text-3)] opacity-0 group-data-[selected=true]/row:opacity-100">
                          ↵
                        </span>
                      </CommandPrimitive.Item>
                    );
                  })}
                </CommandGroup>
              )}

              {visibleActions.length > 0 && (
                <CommandGroup
                  heading="Actions"
                  className="p-0 pb-1 **:[[cmdk-group-heading]]:px-2.5 **:[[cmdk-group-heading]]:pt-2.5 **:[[cmdk-group-heading]]:pb-1.5 **:[[cmdk-group-heading]]:text-[12px] **:[[cmdk-group-heading]]:font-medium **:[[cmdk-group-heading]]:text-[var(--text-4)]"
                >
                  {visibleActions.map((action) => (
                    <CommandPrimitive.Item
                      key={action.id}
                      value={`action:${action.id}`}
                      onSelect={() => action.run()}
                      className={ITEM_CLASS}
                    >
                      <span className="w-7 h-7 shrink-0 rounded-[8px] flex items-center justify-center bg-[var(--bg-chip)] text-[var(--text-soft)]">
                        {renderActionIcon(action.icon)}
                      </span>
                      <span className="flex-1 min-w-0 text-[14px] text-[var(--text-nav)] truncate">
                        {action.label}
                      </span>
                      {action.kbd ? (
                        <kbd className="font-mono text-[11px] text-[var(--text-2)] px-1.5 py-px rounded-[5px] bg-[var(--bg-chip)] border border-[var(--border)]">
                          {action.kbd}
                        </kbd>
                      ) : (
                        <span className="font-mono text-[12px] text-[var(--text-3)] opacity-0 group-data-[selected=true]/row:opacity-100">
                          ↵
                        </span>
                      )}
                    </CommandPrimitive.Item>
                  ))}
                </CommandGroup>
              )}
            </>
          )}

          {/* Action mode (`>`) */}
          {isActionMode && (
            <>
              {visibleActions.length > 0 ? (
                <CommandGroup
                  heading="Actions"
                  className="p-0 pb-1 **:[[cmdk-group-heading]]:px-2.5 **:[[cmdk-group-heading]]:pt-2.5 **:[[cmdk-group-heading]]:pb-1.5 **:[[cmdk-group-heading]]:text-[12px] **:[[cmdk-group-heading]]:font-medium **:[[cmdk-group-heading]]:text-[var(--text-4)]"
                >
                  {visibleActions.map((action) => (
                    <CommandPrimitive.Item
                      key={action.id}
                      value={`action:${action.id}`}
                      onSelect={() => action.run()}
                      className={ITEM_CLASS}
                    >
                      <span className="w-7 h-7 shrink-0 rounded-[8px] flex items-center justify-center bg-[var(--bg-chip)] text-[var(--text-soft)]">
                        {renderActionIcon(action.icon)}
                      </span>
                      <span className="flex-1 min-w-0 text-[14px] text-[var(--text-nav)]">
                        <HighlightedLabel
                          label={action.label}
                          query={actionQuery}
                        />
                      </span>
                      {action.kbd ? (
                        <kbd className="font-mono text-[11px] text-[var(--text-2)] px-1.5 py-px rounded-[5px] bg-[var(--bg-chip)] border border-[var(--border)]">
                          {action.kbd}
                        </kbd>
                      ) : (
                        <span className="font-mono text-[12px] text-[var(--text-3)] opacity-0 group-data-[selected=true]/row:opacity-100">
                          ↵
                        </span>
                      )}
                    </CommandPrimitive.Item>
                  ))}
                </CommandGroup>
              ) : (
                <div className="py-7 px-4 text-center text-[13.5px] text-[var(--text-3)]">
                  No matching actions.
                </div>
              )}
            </>
          )}

          {/* Search mode */}
          {!isActionMode && Boolean(trimmed) && (
            <>
              {results.bookmarks.length > 0 && (
                <CommandGroup
                  heading="Bookmarks"
                  className="p-0 pb-1 **:[[cmdk-group-heading]]:px-2.5 **:[[cmdk-group-heading]]:pt-2.5 **:[[cmdk-group-heading]]:pb-1.5 **:[[cmdk-group-heading]]:text-[12px] **:[[cmdk-group-heading]]:font-medium **:[[cmdk-group-heading]]:text-[var(--text-4)]"
                >
                  {results.bookmarks.map((b) => {
                    const meta = [b.kindName, b.categoryBreadcrumb]
                      .filter(Boolean)
                      .join(" · ");
                    return (
                      <CommandPrimitive.Item
                        key={b.id}
                        value={`bookmark:${b.id}`}
                        onSelect={() => openBookmarkDetail(b)}
                        className={ITEM_CLASS}
                      >
                        <span
                          className="w-7 h-7 shrink-0 rounded-[8px] flex items-center justify-center bg-[var(--bg-chip)] text-[var(--text-3)]"
                          style={colorTintStyle(b.categoryColor)}
                        >
                          <DynamicIcon
                            name={b.categoryIcon}
                            size={15}
                            strokeWidth={1.8}
                          />
                        </span>
                        <span className="flex-1 min-w-0 flex items-baseline gap-2.5">
                          <span className="text-[14px] text-[var(--text-nav)] shrink-0 max-w-[60%] truncate">
                            <HighlightedLabel label={b.title} query={trimmed} />
                          </span>
                          {meta && (
                            <span className="text-[12.5px] text-[var(--text-4)] truncate">
                              {meta}
                            </span>
                          )}
                        </span>
                        <span className="font-mono text-[12px] text-[var(--text-3)] opacity-0 group-data-[selected=true]/row:opacity-100">
                          ↵
                        </span>
                      </CommandPrimitive.Item>
                    );
                  })}
                </CommandGroup>
              )}

              {results.categories.length > 0 && (
                <CommandGroup
                  heading="Categories"
                  className="p-0 pb-1 **:[[cmdk-group-heading]]:px-2.5 **:[[cmdk-group-heading]]:pt-2.5 **:[[cmdk-group-heading]]:pb-1.5 **:[[cmdk-group-heading]]:text-[12px] **:[[cmdk-group-heading]]:font-medium **:[[cmdk-group-heading]]:text-[var(--text-4)]"
                >
                  {results.categories.map((c) => {
                    const countLabel = `${c.bookmarkCount} ${
                      c.bookmarkCount === 1 ? "bookmark" : "bookmarks"
                    }`;
                    const meta = c.parentName
                      ? `${c.parentName} · ${countLabel}`
                      : countLabel;
                    return (
                      <CommandPrimitive.Item
                        key={c.id}
                        value={`category:${c.id}`}
                        onSelect={() => openCategory(c)}
                        className={ITEM_CLASS}
                      >
                        <span
                          className="w-7 h-7 shrink-0 rounded-[8px] flex items-center justify-center bg-[var(--bg-chip)] text-[var(--text-3)]"
                          style={colorTintStyle(c.color)}
                        >
                          <Folder size={15} strokeWidth={1.8} />
                        </span>
                        <span className="flex-1 min-w-0 flex items-baseline gap-2.5">
                          <span className="text-[14px] text-[var(--text-nav)] shrink-0">
                            <HighlightedLabel label={c.name} query={trimmed} />
                          </span>
                          <span className="text-[12.5px] text-[var(--text-4)] truncate">
                            {meta}
                          </span>
                        </span>
                        <span className="font-mono text-[12px] text-[var(--text-3)] opacity-0 group-data-[selected=true]/row:opacity-100">
                          ↵
                        </span>
                      </CommandPrimitive.Item>
                    );
                  })}
                </CommandGroup>
              )}

              {results.prompts.length > 0 && (
                <CommandGroup
                  heading="Prompts"
                  className="p-0 pb-1 **:[[cmdk-group-heading]]:px-2.5 **:[[cmdk-group-heading]]:pt-2.5 **:[[cmdk-group-heading]]:pb-1.5 **:[[cmdk-group-heading]]:text-[12px] **:[[cmdk-group-heading]]:font-medium **:[[cmdk-group-heading]]:text-[var(--text-4)]"
                >
                  {results.prompts.map((p) => {
                    const meta = [p.kindName, p.categoryName]
                      .filter(Boolean)
                      .join(" · ");
                    return (
                      <CommandPrimitive.Item
                        key={p.id}
                        value={`prompt:${p.id}`}
                        onSelect={() => openPrompt(p)}
                        className={ITEM_CLASS}
                      >
                        <span
                          className="w-7 h-7 shrink-0 rounded-[8px] flex items-center justify-center"
                          style={colorTintStyle("var(--cat-prompt)")}
                        >
                          <Terminal size={15} strokeWidth={1.8} />
                        </span>
                        <span className="flex-1 min-w-0 flex items-baseline gap-2.5">
                          <span className="text-[14px] text-[var(--text-nav)] shrink-0 max-w-[60%] truncate">
                            <HighlightedLabel label={p.title} query={trimmed} />
                          </span>
                          {meta && (
                            <span className="text-[12.5px] text-[var(--text-4)] truncate">
                              {meta}
                            </span>
                          )}
                        </span>
                        <span className="font-mono text-[12px] text-[var(--text-3)] opacity-0 group-data-[selected=true]/row:opacity-100">
                          ↵
                        </span>
                      </CommandPrimitive.Item>
                    );
                  })}
                </CommandGroup>
              )}

              {showEmptySearch && (
                <div className="py-5 px-4 text-center text-[13.5px] text-[var(--text-3)]">
                  No matches. Press Tab to ask AI instead.
                </div>
              )}

              {/* Always last: Ask AI */}
              <CommandGroup
                heading="Ask AI"
                className="p-0 pb-1 **:[[cmdk-group-heading]]:px-2.5 **:[[cmdk-group-heading]]:pt-2.5 **:[[cmdk-group-heading]]:pb-1.5 **:[[cmdk-group-heading]]:text-[12px] **:[[cmdk-group-heading]]:font-medium **:[[cmdk-group-heading]]:text-[var(--text-4)]"
              >
                <CommandPrimitive.Item
                  value={`ask-ai:${trimmed}`}
                  onSelect={goAskAi}
                  className={ITEM_CLASS}
                >
                  <span className="w-7 h-7 shrink-0 rounded-[8px] flex items-center justify-center bg-[var(--accent-soft)] text-[var(--accent)]">
                    <Sparkles size={15} strokeWidth={1.8} />
                  </span>
                  <span className="flex-1 min-w-0 flex items-baseline gap-2.5">
                    <span className="text-[14px] text-[var(--text-nav)] truncate">
                      Find tools for &ldquo;{trimmed}&rdquo;
                    </span>
                    <span className="text-[12.5px] text-[var(--text-4)] truncate hidden sm:inline">
                      semantic search + explanation
                    </span>
                  </span>
                  <kbd className="font-mono text-[11px] text-[var(--text-2)] px-1.5 py-px rounded-[5px] bg-[var(--bg-chip)] border border-[var(--border)]">
                    tab
                  </kbd>
                </CommandPrimitive.Item>
              </CommandGroup>
            </>
          )}
        </CommandList>

        {/* Footer */}
        <div className="flex items-center gap-4 flex-wrap px-4 py-2.5 border-t border-[var(--border)] bg-[var(--bg-sunken)] text-[12px] text-[var(--text-3)]">
          <span className="flex items-center gap-1.5">
            <kbd className="font-mono text-[10.5px] px-1.5 py-px rounded-[4px] bg-[var(--bg-chip)] text-[var(--text-soft)]">
              ↑↓
            </kbd>
            Navigate
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="font-mono text-[10.5px] px-1.5 py-px rounded-[4px] bg-[var(--bg-chip)] text-[var(--text-soft)]">
              ↵
            </kbd>
            Open
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="font-mono text-[10.5px] px-1.5 py-px rounded-[4px] bg-[var(--bg-chip)] text-[var(--text-soft)]">
              ⌘↵
            </kbd>
            Open site
          </span>
          <span className="flex-1" />
          <span className="flex items-center gap-1.5 text-[var(--accent-text)]">
            <kbd className="font-mono text-[10.5px] px-1.5 py-px rounded-[4px] bg-[rgba(139,140,248,0.16)] text-[var(--accent-text)]">
              tab
            </kbd>
            Ask AI
          </span>
        </div>
      </Command>
    </CommandDialog>
  );
}
