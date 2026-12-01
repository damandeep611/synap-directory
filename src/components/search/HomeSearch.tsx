"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ChevronDown,
  Folder,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useQuickAdd } from "@/components/admin/QuickAddProvider";
import { Thumbnail } from "@/components/library/Thumbnail";
import { SearchResultCard } from "@/components/search/SearchResultCard";
import { SearchResultsSkeleton } from "@/components/search/SearchResultsSkeleton";
import { DynamicIcon } from "@/components/shell/DynamicIcon";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatAge } from "@/lib/format";
import type { HomeData } from "@/lib/queries/home";
import type { HybridSearchItem, HybridSearchResult } from "@/lib/search";

type HomeSearchProps = {
  data: HomeData;
  initialQuery: string;
  initialScope: string;
  initialResult: HybridSearchResult | null;
  isAdmin: boolean;
  canSeePro: boolean;
};

type Stage = "idle" | "searching" | "results" | "error";

const EASE = [0.2, 0.8, 0.2, 1] as const;
const EXPLAIN_STORAGE_KEY = "devbin:explain-enabled";
const MIN_SKELETON_MS = 450;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseExplainLine(
  rawLine: string
): { summary?: string; id?: string; why?: string } | null {
  const trimmed = rawLine.trim();
  if (!trimmed || trimmed.startsWith("```")) return null;
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    const summary =
      typeof parsed.summary === "string" ? parsed.summary.trim() : undefined;
    const id = typeof parsed.id === "string" ? parsed.id.trim() : undefined;
    const why = typeof parsed.why === "string" ? parsed.why.trim() : undefined;
    if (summary || (id && why)) {
      return { summary, id, why };
    }
  } catch {
    // Ignore malformed or partial JSON lines
  }
  return null;
}

const EXAMPLE_QUERIES = [
  {
    label: "Design inspiration for a SaaS dashboard",
    icon: "pen-tool",
    color: "var(--cat-rose)",
  },
  {
    label: "Auth for a Next.js app",
    icon: "database",
    color: "var(--cat-green)",
  },
  {
    label: "Small embedding models I can self-host",
    icon: "cpu",
    color: "var(--cat-amber)",
  },
  {
    label: "Animation libraries for React",
    icon: "zap",
    color: "var(--cat-violet)",
  },
];

function hexToTint(color: string | null): string {
  if (!color) return "rgba(154, 154, 163, 0.12)";
  return `color-mix(in srgb, ${color} 12%, transparent)`;
}

export function HomeSearch({
  data,
  initialQuery,
  initialScope,
  initialResult,
  isAdmin,
  canSeePro,
}: HomeSearchProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const quickAdd = useQuickAdd();
  const reduceMotion = useReducedMotion();

  const [query, setQuery] = useState(initialQuery);
  const [scope, setScope] = useState(initialScope);
  const [stage, setStage] = useState<Stage>(
    initialResult ? "results" : "idle"
  );
  const [result, setResult] = useState<HybridSearchResult | null>(
    initialResult
  );
  const [activeQuery, setActiveQuery] = useState(
    initialResult ? initialQuery.trim() : ""
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [explainEnabled, setExplainEnabled] = useState(false);
  const [explainSummary, setExplainSummary] = useState<string | null>(null);
  const [whyById, setWhyById] = useState<Record<string, string>>({});
  const [isExplaining, setIsExplaining] = useState(false);
  const [explainError, setExplainError] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const expectedUrlKeyRef = useRef<string | null>(null);
  // The search currently shown, as `${q}\0${scope}`. A ref (not state) so the
  // URL sync effect reacts only to URL changes, never to our own state updates.
  const activeKeyRef = useRef(
    initialResult ? `${initialQuery.trim()}\0${initialScope}` : "\0"
  );
  const lastSearchRef = useRef<{ q: string; scope: string }>({
    q: initialQuery.trim(),
    scope: initialScope,
  });

  const selectedCategory = data.categories.find((c) => c.slug === scope);

  useEffect(() => {
    if (!canSeePro) return;
    try {
      const saved = window.localStorage.getItem(EXPLAIN_STORAGE_KEY);
      if (saved === "true") {
        setExplainEnabled(true);
      }
    } catch {
      // Ignore storage access errors
    }
  }, [canSeePro]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const clearSearch = useCallback(
    ({ push = true }: { push?: boolean } = {}) => {
      abortRef.current?.abort();
      setResult(null);
      setErrorMessage(null);
      setActiveQuery("");
      activeKeyRef.current = "\0";
      setStage("idle");
      setQuery("");
      setScope("");
      if (push) {
        expectedUrlKeyRef.current = "\0";
        window.history.pushState(null, "", "/");
      }
    },
    []
  );

  const runSearch = useCallback(
    async (
      rawQ: string,
      nextScope: string,
      { push = true }: { push?: boolean } = {}
    ) => {
      const trimmed = rawQ.trim();
      if (!trimmed) {
        clearSearch({ push });
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      lastSearchRef.current = { q: trimmed, scope: nextScope };
      setErrorMessage(null);
      setStage("searching");
      setActiveQuery(trimmed);
      activeKeyRef.current = `${trimmed}\0${nextScope}`;

      if (push) {
        const urlParams = new URLSearchParams();
        urlParams.set("q", trimmed);
        if (nextScope) {
          urlParams.set("scope", nextScope);
        }
        expectedUrlKeyRef.current = `${trimmed}\0${nextScope}`;
        window.history.pushState(null, "", `/?${urlParams.toString()}`);
      }

      const apiParams = new URLSearchParams({
        mode: "hybrid",
        q: trimmed,
      });
      if (nextScope) {
        apiParams.set("scope", nextScope);
      }

      try {
        const [res] = await Promise.all([
          fetch(`/api/search?${apiParams.toString()}`, {
            signal: controller.signal,
          }),
          wait(MIN_SKELETON_MS),
        ]);

        if (controller.signal.aborted) return;

        if (!res.ok) {
          setErrorMessage(
            res.status === 429
              ? "Too many searches. Wait a moment and try again."
              : "Search failed. Try again."
          );
          setStage("error");
          return;
        }

        const json = (await res.json()) as HybridSearchResult;
        if (controller.signal.aborted) return;

        setResult(json);
        setStage("results");
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        if (!controller.signal.aborted) {
          setErrorMessage("Search failed. Try again.");
          setStage("error");
        }
      }
    },
    [clearSearch]
  );

  // Sync browser Back / Forward navigation with search state.
  // Next.js applies history.pushState to useSearchParams() inside a transition,
  // so searchParams can lag behind our own state for a render. This effect
  // must therefore only react to URL changes, reading the current search
  // from a ref instead of depending on activeQuery.
  useEffect(() => {
    const urlQ = searchParams.get("q") ?? "";
    const urlScope = searchParams.get("scope") ?? "";
    const urlKey = `${urlQ.trim()}\0${urlScope}`;

    // A URL change we pushed ourselves: nothing to do.
    if (expectedUrlKeyRef.current === urlKey) {
      expectedUrlKeyRef.current = null;
      return;
    }

    // Back / Forward (or any outside URL change) to a different search.
    if (urlKey !== activeKeyRef.current) {
      if (!urlQ.trim()) {
        clearSearch({ push: false });
      } else {
        setQuery(urlQ);
        setScope(urlScope);
        void runSearch(urlQ, urlScope, { push: false });
      }
    }
  }, [searchParams, clearSearch, runSearch]);

  const topExplainIds =
    stage === "results" && result
      ? result.items.slice(0, 8).map((item) => item.id)
      : [];
  const topExplainIdsKey = topExplainIds.join(",");
  const shouldExplain =
    stage === "results" &&
    activeQuery.length > 0 &&
    canSeePro &&
    explainEnabled &&
    topExplainIds.length > 0;

  useEffect(() => {
    if (!shouldExplain) {
      setExplainSummary(null);
      setWhyById({});
      setIsExplaining(false);
      setExplainError(false);
      return;
    }

    const controller = new AbortController();
    const ids = topExplainIdsKey ? topExplainIdsKey.split(",") : [];

    setExplainSummary(null);
    setWhyById({});
    setIsExplaining(true);
    setExplainError(false);

    async function runExplain() {
      let gotAny = false;
      try {
        const res = await fetch("/api/explain", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            query: activeQuery,
            ids,
          }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          if (!controller.signal.aborted) setExplainError(true);
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        const applyParsed = (rawLine: string) => {
          const parsed = parseExplainLine(rawLine);
          if (!parsed) return;
          if (parsed.summary) {
            gotAny = true;
            setExplainSummary(parsed.summary);
          }
          if (parsed.id && parsed.why) {
            gotAny = true;
            const id = parsed.id;
            const why = parsed.why;
            setWhyById((prev) => ({ ...prev, [id]: why }));
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            applyParsed(line);
          }
        }

        buffer += decoder.decode();
        if (buffer.trim()) {
          applyParsed(buffer);
        }

        if (!controller.signal.aborted && !gotAny) {
          setExplainError(true);
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        if (!controller.signal.aborted) setExplainError(true);
      } finally {
        if (!controller.signal.aborted) {
          setIsExplaining(false);
        }
      }
    }

    runExplain();
    return () => controller.abort();
  }, [shouldExplain, activeQuery, topExplainIdsKey]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void runSearch(query, scope);
  }

  function handleResultClick(item: HybridSearchItem) {
    if (item.hasContent || !item.url) {
      router.push(`/prompts?p=${encodeURIComponent(item.id)}`);
      return;
    }
    navigator.sendBeacon?.(`/api/bookmarks/${item.id}/click`);
    window.open(item.url, "_blank", "noopener,noreferrer");
  }

  const compact = stage !== "idle";
  const showExplainSwitch = canSeePro && explainEnabled;
  const hintText =
    stage === "searching"
      ? `Searching ${data.bookmarkCount} bookmarks…`
      : stage === "results"
        ? "↵ to search again"
        : "↵ to search";

  return (
    <div className="px-5 sm:px-9 pt-4 pb-16">
      {/* Top-right bar */}
      <div className="flex items-center justify-end gap-2.5 flex-wrap">
        <span className="text-[13px] text-[var(--text-3)]">
          {data.bookmarkCount} bookmarks · {data.tagCount} tags
        </span>
        {isAdmin && quickAdd && (
          <button
            type="button"
            onClick={() => quickAdd.openAdd()}
            className="inline-flex items-center gap-1.5 h-8 px-[13px] rounded-[9px] bg-[var(--text-1)] text-[var(--bg-app)] text-[13.5px] font-medium hover:opacity-90 transition-opacity cursor-pointer"
          >
            <Plus size={13} strokeWidth={2.4} />
            Add
          </button>
        )}
      </div>

      {/* Hero */}
      <AnimatePresence initial={false}>
        {!compact && (
          <motion.div
            key="home-hero"
            initial={
              reduceMotion
                ? false
                : { opacity: 0, height: 0, y: -16, scale: 0.98 }
            }
            animate={{ opacity: 1, height: "auto", y: 0, scale: 1 }}
            exit={
              reduceMotion
                ? { opacity: 0 }
                : { opacity: 0, height: 0, y: -16, scale: 0.98 }
            }
            transition={
              reduceMotion ? { duration: 0 } : { duration: 0.46, ease: EASE }
            }
            className="overflow-hidden"
          >
            <div className="max-w-[760px] mx-auto pt-12 sm:pt-14 flex flex-col items-center gap-3.5 text-center">
              <span className="inline-flex items-center gap-[7px] h-7 px-3 pl-2.5 rounded-full border border-[rgba(139,140,248,0.22)] bg-[rgba(139,140,248,0.07)] text-[12.5px] text-[var(--accent-text)]">
                <Sparkles size={12} strokeWidth={2} />
                AI search across your library
              </span>
              <h1 className="m-0 text-[32px] sm:text-[40px] leading-[1.12] font-semibold tracking-[-0.03em] text-[var(--text-1)]">
                What are you building?
              </h1>
              <p className="m-0 max-w-[520px] text-[15px] leading-[1.55] text-[var(--text-2)]">
                Describe the project. devbin searches every tool, library, repo
                and model you&apos;ve saved, and explains which ones fit.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Search form */}
      <motion.form
        layout={!reduceMotion}
        transition={
          reduceMotion
            ? { duration: 0 }
            : { layout: { duration: 0.46, ease: EASE } }
        }
        onSubmit={handleSubmit}
        className={`relative mx-auto bg-[var(--bg-raised)] border rounded-[16px] flex flex-col shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_24px_48px_-24px_rgba(0,0,0,0.6)] focus-within:border-[rgba(139,140,248,0.55)] focus-within:shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_0_0_3px_rgba(139,140,248,0.12),0_24px_48px_-24px_rgba(0,0,0,0.6)] transition-[border-color,box-shadow] duration-200 ${
          compact
            ? "max-w-[1080px] mt-[14px] pt-[10px] pr-[10px] pb-[10px] pl-4 gap-2 border-[var(--accent-border)]"
            : "max-w-[760px] mt-[30px] pt-3.5 pr-3 pb-3 pl-[18px] gap-3.5 border-white/10"
        }`}
      >
        {/* Searching indicator */}
        <div
          aria-hidden="true"
          className="absolute left-4 right-4 top-0 h-[2px] overflow-hidden rounded-[2px]"
        >
          {stage === "searching" &&
            (reduceMotion ? (
              <span className="block h-full w-full bg-[var(--accent)] opacity-70" />
            ) : (
              <motion.span
                className="block h-full w-[40%]"
                style={{
                  background:
                    "linear-gradient(90deg, transparent, var(--accent), transparent)",
                }}
                animate={{ x: ["-100%", "250%"] }}
                transition={{
                  duration: 1.1,
                  ease: [0.4, 0, 0.2, 1],
                  repeat: Infinity,
                }}
              />
            ))}
        </div>

        <label htmlFor="home-search-input" className="sr-only">
          Describe what you need
        </label>
        <input
          id="home-search-input"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. design inspiration for a SaaS dashboard I'm about to build"
          className={`w-full bg-transparent border-0 outline-none focus-visible:shadow-none text-[var(--text-1)] placeholder:text-[var(--text-4)] py-1.5 transition-[font-size] duration-300 ${
            compact ? "text-[15px]" : "text-[16px]"
          }`}
        />

        <div className="flex items-center gap-2 flex-wrap">
          <DropdownMenu>
            <DropdownMenuTrigger className="inline-flex items-center gap-1.5 h-[30px] px-2.5 border border-white/[0.09] rounded-[8px] bg-transparent hover:bg-white/[0.06] text-[12.5px] text-[var(--text-body)] cursor-pointer transition-colors">
              <Folder size={13} strokeWidth={1.8} />
              <span>
                {selectedCategory ? selectedCategory.name : "All categories"}
              </span>
              <ChevronDown size={11} strokeWidth={2.2} />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              className="w-52 bg-[var(--bg-raised)] border-[var(--border-strong)]"
            >
              <DropdownMenuItem
                onClick={() => {
                  setScope("");
                  if (query.trim()) void runSearch(query, "");
                }}
                className="cursor-pointer"
              >
                All categories
              </DropdownMenuItem>
              {data.categories.map((cat) => (
                <DropdownMenuItem
                  key={cat.id}
                  onClick={() => {
                    setScope(cat.slug);
                    if (query.trim()) void runSearch(query, cat.slug);
                  }}
                  className="cursor-pointer flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <DynamicIcon
                      name={cat.icon}
                      size={13}
                      style={{ color: cat.color ?? "var(--text-3)" }}
                    />
                    <span>{cat.name}</span>
                  </span>
                  <span className="text-[11px] font-mono text-[var(--text-4)]">
                    {cat.count}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <button
            type="button"
            role="switch"
            aria-checked={canSeePro ? explainEnabled : false}
            disabled={!canSeePro}
            title={!canSeePro ? "Sign in to get an explanation" : undefined}
            onClick={() => {
              if (!canSeePro) return;
              setExplainEnabled((prev) => {
                const next = !prev;
                try {
                  window.localStorage.setItem(
                    EXPLAIN_STORAGE_KEY,
                    next ? "true" : "false"
                  );
                } catch {
                  // Ignore storage access errors
                }
                return next;
              });
            }}
            className={`inline-flex items-center gap-2 h-[30px] px-2.5 rounded-[8px] border text-[12.5px] transition-colors ${
              !canSeePro
                ? "border-white/[0.06] text-[var(--text-4)] opacity-70 cursor-not-allowed"
                : explainEnabled
                  ? "border-[rgba(139,140,248,0.35)] bg-[rgba(139,140,248,0.1)] text-[var(--text-1)] cursor-pointer"
                  : "border-white/[0.09] text-[var(--text-body)] hover:bg-white/[0.06] cursor-pointer"
            }`}
          >
            <span
              className={`w-[26px] h-[15px] rounded-full p-[2px] flex items-center transition-colors ${
                canSeePro && explainEnabled
                  ? "bg-[var(--accent)] justify-end"
                  : "bg-white/[0.14] justify-start"
              }`}
            >
              <span className="w-[11px] h-[11px] rounded-full bg-[var(--text-1)]" />
            </span>
            <span>Explain with AI</span>
            <span className="text-[10.5px] font-semibold tracking-[0.03em] px-1.5 py-px rounded-[5px] bg-[rgba(139,140,248,0.16)] text-[var(--accent-text)]">
              PRO
            </span>
          </button>

          <span className="flex-1" />

          <span className="hidden sm:inline font-mono text-[11px] text-[var(--text-4)]">
            {hintText}
          </span>

          <button
            type="submit"
            disabled={stage === "searching"}
            aria-label="Search"
            className="w-[34px] h-[34px] rounded-[10px] border-0 bg-[var(--accent)] text-[var(--bg-app)] flex items-center justify-center cursor-pointer hover:-translate-y-px transition-transform disabled:opacity-60"
          >
            <ArrowRight size={16} strokeWidth={2.3} />
          </button>
        </div>
      </motion.form>

      {/* Example query chips */}
      <AnimatePresence initial={false}>
        {!compact && (
          <motion.div
            key="home-chips"
            initial={
              reduceMotion
                ? false
                : { opacity: 0, height: 0, y: -16, scale: 0.98 }
            }
            animate={{ opacity: 1, height: "auto", y: 0, scale: 1 }}
            exit={
              reduceMotion
                ? { opacity: 0 }
                : { opacity: 0, height: 0, y: -16, scale: 0.98 }
            }
            transition={
              reduceMotion ? { duration: 0 } : { duration: 0.4, ease: EASE }
            }
            className="overflow-hidden"
          >
            <div className="max-w-[760px] mx-auto mt-3.5 flex flex-wrap gap-2 justify-center">
              {EXAMPLE_QUERIES.map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  onClick={() => {
                    setQuery(ex.label);
                    void runSearch(ex.label, scope);
                  }}
                  className="inline-flex items-center gap-[7px] h-8 px-[13px] pl-[11px] rounded-full bg-[var(--bg-card)] border border-white/[0.08] hover:bg-[var(--bg-hover)] hover:border-white/[0.16] text-[13px] text-[var(--text-body)] hover:text-[var(--text-1)] transition-colors cursor-pointer"
                >
                  <DynamicIcon
                    name={ex.icon}
                    size={13}
                    strokeWidth={1.9}
                    style={{ color: ex.color }}
                    className="shrink-0"
                  />
                  <span>{ex.label}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Searching skeleton */}
      {stage === "searching" && (
        <SearchResultsSkeleton showExplain={showExplainSwitch} />
      )}

      {/* Error state */}
      {stage === "error" && (
        <motion.section
          aria-label="Search error"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduceMotion ? 0 : 0.3 }}
          className="max-w-[1080px] mx-auto mt-7 flex flex-col gap-4"
        >
          <div className="flex items-baseline gap-2.5 flex-wrap min-h-[28px]">
            <span className="flex-1" />
            <button
              type="button"
              onClick={() => clearSearch()}
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[7px] bg-transparent hover:bg-white/[0.06] text-[12.5px] text-[var(--text-2)] cursor-pointer transition-colors"
            >
              <X size={12} strokeWidth={2.2} />
              Clear search
            </button>
          </div>
          <div className="rounded-[12px] bg-[var(--bg-card)] border border-[var(--border)] p-8 flex flex-col items-center gap-3 text-center">
            <p className="m-0 text-[14px] text-[var(--text-2)]">
              {errorMessage ?? "Search failed. Try again."}
            </p>
            <button
              type="button"
              onClick={() =>
                void runSearch(
                  lastSearchRef.current.q,
                  lastSearchRef.current.scope
                )
              }
              className="h-8 px-3.5 rounded-[8px] bg-[var(--bg-chip)] hover:bg-[var(--bg-hover)] border border-[var(--border)] text-[13px] font-medium text-[var(--text-1)] cursor-pointer transition-colors"
            >
              Try again
            </button>
          </div>
        </motion.section>
      )}

      {/* Results */}
      {stage === "results" && result && (
        <section
          aria-label="Search results"
          className="max-w-[1080px] mx-auto mt-7 flex flex-col gap-4"
        >
          <motion.div
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: reduceMotion ? 0 : 0.3 }}
            className="flex items-baseline gap-2.5 flex-wrap min-h-[28px]"
          >
            <h2 className="m-0 text-[15px] font-semibold text-[var(--text-1)]">
              {result.items.length}{" "}
              {result.items.length === 1 ? "match" : "matches"}
            </h2>
            <span className="text-[12.5px] text-[var(--text-3)]">
              {result.degraded ? "keyword only" : "keyword + semantic"}
            </span>
            <span className="flex-1" />
            <button
              type="button"
              onClick={() => clearSearch()}
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[7px] bg-transparent hover:bg-white/[0.06] text-[12.5px] text-[var(--text-2)] cursor-pointer transition-colors"
            >
              <X size={12} strokeWidth={2.2} />
              Clear search
            </button>
          </motion.div>

          {showExplainSwitch && result.items.length > 0 && (
            <>
              {explainError ? (
                <p className="m-0 text-[12.5px] text-[var(--text-3)]">
                  Couldn&apos;t generate an explanation
                </p>
              ) : isExplaining || explainSummary ? (
                <motion.div
                  initial={
                    reduceMotion ? false : { opacity: 0, y: 10, scale: 0.985 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={
                    reduceMotion
                      ? { duration: 0 }
                      : { duration: 0.42, ease: EASE }
                  }
                  className="bg-[var(--bg-card)] border border-[rgba(139,140,248,0.22)] rounded-[14px] px-[18px] py-4 flex flex-col gap-2"
                >
                  <div className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--accent-text)]">
                    <Sparkles size={13} strokeWidth={2} />
                    <span>devbin&apos;s take</span>
                  </div>
                  {explainSummary ? (
                    <p className="m-0 text-[14.5px] leading-[1.65] text-[var(--text-1)]/90">
                      {explainSummary}
                    </p>
                  ) : (
                    <div
                      className="flex flex-col gap-2 py-0.5"
                      aria-label="Generating explanation"
                    >
                      <span className="skeleton w-[92%] h-[13px] rounded-[5px]" />
                      <span className="skeleton w-[74%] h-[13px] rounded-[5px]" />
                    </div>
                  )}
                </motion.div>
              ) : null}
            </>
          )}

          {result.items.length === 0 ? (
            <div className="rounded-[12px] bg-[var(--bg-card)] border border-[var(--border)] p-8 text-center">
              <p className="m-0 text-[14px] text-[var(--text-2)]">
                No matches. Try fewer words, or ask AI.
              </p>
            </div>
          ) : (
            <div
              key={activeQuery}
              className="grid grid-cols-1 md:grid-cols-2 gap-3"
            >
              {result.items.map((item, index) => (
                <SearchResultCard
                  key={item.id}
                  item={item}
                  why={showExplainSwitch ? (whyById[item.id] ?? null) : null}
                  index={index}
                  onOpen={handleResultClick}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Idle sections */}
      {stage === "idle" && (
        <motion.div
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduceMotion ? 0 : 0.3 }}
        >
          {/* Recently added */}
          <section
            aria-label="Recently added"
            className="max-w-[1080px] mx-auto mt-16 flex flex-col gap-3.5"
          >
            <div className="flex items-baseline justify-between">
              <h2 className="m-0 text-[15px] font-semibold text-[var(--text-1)]">
                Recently added
              </h2>
              <Link
                href="/library"
                className="text-[13px] text-[var(--accent-text)] hover:text-[var(--accent-hover)] no-underline"
              >
                View library →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {data.recent.map((b) => (
                <Link
                  key={b.id}
                  href={`/library?b=${encodeURIComponent(b.id)}`}
                  className="flex flex-col rounded-[14px] overflow-hidden bg-[var(--bg-card)] border border-[var(--border)] hover:bg-[var(--bg-card-hover)] hover:border-white/[0.13] hover:-translate-y-0.5 transition-all no-underline text-inherit"
                >
                  <div className="px-1.5 pt-1.5">
                    <Thumbnail
                      title={b.title}
                      imageUrl={b.imageUrl}
                      heightClass="h-[128px]"
                      className="rounded-[10px]"
                    />
                  </div>
                  <div className="px-3.5 pt-3 pb-3.5 flex flex-col gap-1.5 flex-1">
                    <span className="text-[14px] font-medium text-[var(--text-1)] truncate">
                      {b.title}
                    </span>
                    <span className="text-[12.5px] leading-[1.45] text-[var(--text-2)] line-clamp-2 flex-1">
                      {b.description || "Saved in library"}
                    </span>
                    <div className="flex items-center gap-1.5 mt-1 text-[12px] text-[var(--text-3)]">
                      <span className="flex-1 truncate">
                        {b.kindName}
                        {b.domain ? ` · ${b.domain}` : ""}
                      </span>
                      <span className="shrink-0">
                        {formatAge(b.createdAt)}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          {/* Browse */}
          <section
            aria-label="Browse categories"
            className="max-w-[1080px] mx-auto mt-12 flex flex-col gap-3.5"
          >
            <h2 className="m-0 text-[15px] font-semibold text-[var(--text-1)]">
              Browse
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {data.categories.map((c) => (
                <Link
                  key={c.id}
                  href={`/c/${c.path}`}
                  className="flex flex-col gap-3 p-4 rounded-[14px] bg-[var(--bg-card)] border border-[var(--border)] hover:bg-[var(--bg-card-hover)] hover:border-white/[0.13] hover:-translate-y-0.5 transition-all no-underline text-inherit"
                >
                  <div className="flex items-center justify-between">
                    <span
                      style={{
                        backgroundColor: hexToTint(c.color),
                        color: c.color ?? "var(--text-2)",
                      }}
                      className="w-9 h-9 rounded-[10px] flex items-center justify-center"
                    >
                      <DynamicIcon
                        name={c.icon}
                        size={17}
                        strokeWidth={1.8}
                      />
                    </span>
                    <span className="text-[12.5px] font-mono text-[var(--text-3)]">
                      {c.count}
                    </span>
                  </div>
                  <span className="text-[14.5px] font-medium text-[var(--text-1)]">
                    {c.name}
                  </span>
                  <span className="text-[12.5px] leading-[1.5] text-[var(--text-3)] line-clamp-2">
                    {c.childSummary}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        </motion.div>
      )}
    </div>
  );
}
