"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ChevronDown, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { useQuickAdd } from "@/components/admin/QuickAddProvider";
import { DynamicIcon } from "@/components/shell/DynamicIcon";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { recordCopy } from "@/lib/actions/prompts";
import type { PromptGroup, PromptItem } from "@/lib/queries/prompts";
import { PromptCard } from "./PromptCard";
import { PromptDrawer } from "./PromptDrawer";

type PromptSort = "most-used" | "newest";

const STORAGE_KEY = "devbin:prompt-vars";
const EMPTY_VARS: Record<string, Record<string, string>> = {};
const varListeners = new Set<() => void>();
let cachedRawVars: string | null = null;
let cachedParsedVars: Record<string, Record<string, string>> = EMPTY_VARS;

function subscribeVars(cb: () => void) {
  varListeners.add(cb);
  return () => varListeners.delete(cb);
}

function getVarsSnapshot(): Record<string, Record<string, string>> {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (raw === cachedRawVars) return cachedParsedVars;
    cachedRawVars = raw;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        cachedParsedVars = parsed as Record<string, Record<string, string>>;
        return cachedParsedVars;
      }
    }
  } catch {
    // ignore storage errors
  }
  cachedParsedVars = EMPTY_VARS;
  return cachedParsedVars;
}

function getVarsServerSnapshot(): Record<string, Record<string, string>> {
  return EMPTY_VARS;
}

function writeStoredVars(next: Record<string, Record<string, string>>) {
  try {
    const raw = JSON.stringify(next);
    cachedRawVars = raw;
    cachedParsedVars = next;
    window.sessionStorage.setItem(STORAGE_KEY, raw);
  } catch {
    // ignore storage errors
  }
  for (const cb of varListeners) cb();
}

type PromptsViewProps = {
  prompts: PromptItem[];
  groups: PromptGroup[];
  isAdmin: boolean;
  initialPromptId?: string | null;
};

export function PromptsView({
  prompts,
  groups,
  isAdmin,
  initialPromptId = null,
}: PromptsViewProps) {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const quickAdd = useQuickAdd();

  const [selectedGroupId, setSelectedGroupId] = useState<string>("all");
  const [sort, setSort] = useState<PromptSort>("most-used");
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(initialPromptId);
  const [prevInitialId, setPrevInitialId] = useState<string | null>(
    initialPromptId
  );

  if (prevInitialId !== initialPromptId) {
    setPrevInitialId(initialPromptId);
    if (initialPromptId) {
      setActiveId(initialPromptId);
    }
  }
  const [copyCounts, setCopyCounts] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    for (const p of prompts) map[p.id] = p.copyCount;
    return map;
  });
  const valuesByPrompt = useSyncExternalStore(
    subscribeVars,
    getVarsSnapshot,
    getVarsServerSnapshot
  );

  // Global "/" shortcut to focus search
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

  const promptsWithCounts = useMemo(
    () =>
      prompts.map((p) => ({
        ...p,
        copyCount: copyCounts[p.id] ?? p.copyCount,
      })),
    [prompts, copyCounts]
  );

  const countsByGroup = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of promptsWithCounts) {
      if (p.categoryId) {
        map.set(p.categoryId, (map.get(p.categoryId) ?? 0) + 1);
      }
    }
    return map;
  }, [promptsWithCounts]);

  const filteredPrompts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = promptsWithCounts.filter((p) => {
      if (selectedGroupId !== "all" && p.categoryId !== selectedGroupId) {
        return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        (p.description?.toLowerCase().includes(q) ?? false) ||
        p.content.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sort === "newest") {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (b.copyCount !== a.copyCount) {
        return b.copyCount - a.copyCount;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [promptsWithCounts, selectedGroupId, query, sort]);

  const activePrompt = useMemo(
    () => promptsWithCounts.find((p) => p.id === activeId) ?? null,
    [promptsWithCounts, activeId]
  );

  const handleChangeVar = useCallback(
    (varName: string, value: string) => {
      if (!activeId) return;
      const current = getVarsSnapshot();
      writeStoredVars({
        ...current,
        [activeId]: {
          ...(current[activeId] ?? {}),
          [varName]: value,
        },
      });
    },
    [activeId]
  );

  const copyTextAndRecord = useCallback(
    async (prompt: PromptItem, text: string) => {
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        toast.error("Could not copy to clipboard");
        return;
      }

      setCopyCounts((prev) => ({
        ...prev,
        [prompt.id]: (prev[prompt.id] ?? prompt.copyCount) + 1,
      }));
      void recordCopy(prompt.id);
    },
    []
  );

  const handleQuickCopy = useCallback(
    (prompt: PromptItem) => {
      void copyTextAndRecord(prompt, prompt.content);
    },
    [copyTextAndRecord]
  );

  const handleDrawerCopy = useCallback(
    (prompt: PromptItem, substitutedText: string) => {
      void copyTextAndRecord(prompt, substitutedText);
    },
    [copyTextAndRecord]
  );

  return (
    <div className="relative flex flex-col min-h-full">
      {/* Header */}
      <div className="flex items-end gap-4 flex-wrap px-6 sm:px-8 pt-7 sm:pt-8">
        <div className="flex-1 min-w-[240px] flex flex-col gap-1.5">
          <h1 className="m-0 text-[24px] font-semibold tracking-[-0.022em] text-[var(--text-1)]">
            Prompts
          </h1>
          <p className="m-0 text-[13.5px] text-[var(--text-2)]">
            Pick one, fill in the blanks, copy. Prompts you use most rise to the
            top.
          </p>
        </div>

        <label className="flex items-center gap-2 h-[34px] w-[280px] max-w-full pl-3 pr-2 bg-[var(--bg-raised)] border border-white/[0.08] rounded-[9px] text-[var(--text-4)] focus-within:border-[rgba(139,140,248,0.55)] focus-within:shadow-[0_0_0_3px_rgba(139,140,248,0.12)]">
          <Search size={14} strokeWidth={1.9} className="shrink-0" />
          <input
            ref={searchInputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search prompts"
            placeholder="Search prompts"
            className="flex-1 min-w-0 bg-transparent border-0 outline-none focus-visible:shadow-none text-[var(--text-1)] placeholder:text-[var(--text-4)] text-[13.5px]"
          />
          <kbd className="font-mono text-[10.5px] text-[var(--text-2)] px-[5px] rounded-[4px] bg-[var(--bg-chip)]">
            /
          </kbd>
        </label>

        {isAdmin && (
          <button
            type="button"
            onClick={() => quickAdd?.openAdd({ defaultHasContent: true })}
            className="flex items-center gap-1.5 h-[34px] px-[13px] rounded-[9px] bg-[var(--text-1)] text-[var(--bg-app)] text-[13.5px] font-medium hover:opacity-90 transition-opacity cursor-pointer"
          >
            <Plus size={13} strokeWidth={2.4} />
            New prompt
          </button>
        )}
      </div>

      {/* Group tabs + sort */}
      <div className="flex items-center gap-3 mx-6 sm:mx-8 mt-[22px] border-b border-[var(--border)] flex-wrap">
        <div
          role="tablist"
          aria-label="Groups"
          className="flex-1 flex gap-5 overflow-x-auto no-scrollbar"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedGroupId === "all"}
            onClick={() => setSelectedGroupId("all")}
            className={`flex items-center gap-[7px] h-[38px] px-0.5 -mb-px bg-transparent border-0 border-b-[1.5px] text-[13.5px] whitespace-nowrap cursor-pointer transition-colors ${
              selectedGroupId === "all"
                ? "border-[var(--text-1)] text-[var(--text-1)] font-medium"
                : "border-transparent text-[var(--text-3)] hover:text-[var(--text-1)]"
            }`}
          >
            <span>All</span>
            <span className="text-[12px] text-[var(--text-4)]">
              {promptsWithCounts.length}
            </span>
          </button>

          {groups.map((g) => {
            const isSelected = selectedGroupId === g.id;
            const count = countsByGroup.get(g.id) ?? 0;
            const iconColor = g.color || "var(--cat-gray)";
            return (
              <button
                key={g.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedGroupId(g.id)}
                className={`flex items-center gap-[7px] h-[38px] px-0.5 -mb-px bg-transparent border-0 border-b-[1.5px] text-[13.5px] whitespace-nowrap cursor-pointer transition-colors ${
                  isSelected
                    ? "border-[var(--text-1)] text-[var(--text-1)] font-medium"
                    : "border-transparent text-[var(--text-3)] hover:text-[var(--text-1)]"
                }`}
              >
                <span style={{ color: iconColor }} className="flex items-center">
                  <DynamicIcon
                    name={g.icon ?? "sparkles"}
                    size={14}
                    strokeWidth={1.9}
                  />
                </span>
                <span>{g.name}</span>
                <span className="text-[12px] text-[var(--text-4)]">{count}</span>
              </button>
            );
          })}
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-1.5 h-7 px-2 mb-1 rounded-[7px] bg-transparent border-0 text-[var(--text-2)] hover:bg-white/[0.07] text-[12.5px] cursor-pointer transition-colors">
            <span>{sort === "most-used" ? "Most used" : "Newest"}</span>
            <ChevronDown size={12} strokeWidth={2.2} />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-36 bg-[var(--bg-raised)] border-[var(--border-strong)]"
          >
            <DropdownMenuItem
              onClick={() => setSort("most-used")}
              className="text-[13px] cursor-pointer"
            >
              Most used
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => setSort("newest")}
              className="text-[13px] cursor-pointer"
            >
              Newest
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Prompt cards grid */}
      <div
        className={`px-6 sm:px-8 pt-5 pb-10 grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4 content-start transition-[padding] duration-200 ${
          activePrompt ? "min-[900px]:pr-[532px]" : ""
        }`}
      >
        {filteredPrompts.length === 0 ? (
          <div className="col-span-full py-16 text-center text-[13.5px] text-[var(--text-3)]">
            {!query.trim() && selectedGroupId !== "all"
              ? "No prompts in this group yet."
              : "No prompts match your filter."}
          </div>
        ) : (
          filteredPrompts.map((prompt) => (
            <PromptCard
              key={prompt.id}
              prompt={prompt}
              selected={activeId === prompt.id}
              onOpen={setActiveId}
              onQuickCopy={handleQuickCopy}
            />
          ))
        )}
      </div>

      {/* Drawer (desktop absolute right panel / mobile bottom sheet) */}
      <PromptDrawer
        prompt={activePrompt}
        values={activePrompt ? (valuesByPrompt[activePrompt.id] ?? {}) : {}}
        isAdmin={isAdmin}
        onChangeValue={handleChangeVar}
        onCopy={handleDrawerCopy}
        onClose={() => setActiveId(null)}
      />
    </div>
  );
}
