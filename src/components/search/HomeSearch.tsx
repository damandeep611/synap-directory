"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ChevronDown,
  ExternalLink,
  Folder,
  Info,
  Plus,
  Sparkles,
} from "lucide-react";
import { useQuickAdd } from "@/components/admin/QuickAddProvider";
import { Thumbnail } from "@/components/library/Thumbnail";
import { DynamicIcon } from "@/components/shell/DynamicIcon";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatAge } from "@/lib/format";
import type { HomeData } from "@/lib/queries/home";
import type { HybridSearchResult } from "@/lib/search";

type HomeSearchProps = {
  data: HomeData;
  initialQuery: string;
  initialScope: string;
  initialResult: HybridSearchResult | null;
  isAdmin: boolean;
  canSeePro: boolean;
};

const EXPLAIN_STORAGE_KEY = "devbin:explain-enabled";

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
  const quickAdd = useQuickAdd();
  const [isPending, startTransition] = useTransition();

  const [query, setQuery] = useState(initialQuery);
  const [scope, setScope] = useState(initialScope);
  const [explainEnabled, setExplainEnabled] = useState(false);
  const [explainSummary, setExplainSummary] = useState<string | null>(null);
  const [whyById, setWhyById] = useState<Record<string, string>>({});
  const [isExplaining, setIsExplaining] = useState(false);
  const [explainError, setExplainError] = useState(false);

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

  const hasQuery = initialQuery.trim().length > 0 && initialResult !== null;
  const topExplainIds =
    hasQuery && initialResult
      ? initialResult.items.slice(0, 8).map((item) => item.id)
      : [];
  const topExplainIdsKey = topExplainIds.join(",");
  const shouldExplain =
    hasQuery && canSeePro && explainEnabled && topExplainIds.length > 0;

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
            query: initialQuery.trim(),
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
  }, [shouldExplain, initialQuery, topExplainIdsKey]);

  function navigateSearch(nextQuery: string, nextScope: string) {
    const trimmed = nextQuery.trim();
    if (!trimmed) {
      startTransition(() => {
        router.push("/");
      });
      return;
    }
    const params = new URLSearchParams();
    params.set("q", trimmed);
    if (nextScope) {
      params.set("scope", nextScope);
    }
    startTransition(() => {
      router.push(`/?${params.toString()}`);
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    navigateSearch(query, scope);
  }

  function handleClear() {
    setQuery("");
    setScope("");
    startTransition(() => {
      router.push("/");
    });
  }

  function handleResultClick(item: HybridSearchResult["items"][number]) {
    if (item.hasContent || !item.url) {
      router.push(`/prompts?p=${encodeURIComponent(item.id)}`);
      return;
    }
    navigator.sendBeacon?.(`/api/bookmarks/${item.id}/click`);
    window.open(item.url, "_blank", "noopener,noreferrer");
  }

  const showExplainSwitch = canSeePro && explainEnabled;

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
      <div className="max-w-[760px] mx-auto pt-12 sm:pt-14 flex flex-col items-center gap-3.5 text-center">
        <span className="inline-flex items-center gap-[7px] h-7 px-3 pl-2.5 rounded-full border border-[rgba(139,140,248,0.22)] bg-[rgba(139,140,248,0.07)] text-[12.5px] text-[var(--accent-text)]">
          <Sparkles size={12} strokeWidth={2} />
          AI search across your library
        </span>
        <h1 className="m-0 text-[32px] sm:text-[40px] leading-[1.12] font-semibold tracking-[-0.03em] text-[var(--text-1)]">
          What are you building?
        </h1>
        <p className="m-0 max-w-[520px] text-[15px] leading-[1.55] text-[var(--text-2)]">
          Describe the project. devbin searches every tool, library, repo and
          model you&apos;ve saved, and explains which ones fit.
        </p>
      </div>

      {/* Search form */}
      <form
        onSubmit={handleSubmit}
        className="max-w-[760px] mx-auto mt-[30px] bg-[var(--bg-raised)] border border-white/10 rounded-[16px] pt-3.5 pr-3 pb-3 pl-[18px] flex flex-col gap-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_24px_48px_-24px_rgba(0,0,0,0.6)] focus-within:border-[rgba(139,140,248,0.55)] focus-within:shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_0_0_3px_rgba(139,140,248,0.12),0_24px_48px_-24px_rgba(0,0,0,0.6)] transition-shadow"
      >
        <label htmlFor="home-search-input" className="sr-only">
          Describe what you need
        </label>
        <input
          id="home-search-input"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. design inspiration for a SaaS dashboard I'm about to build"
          className="w-full bg-transparent border-0 outline-none focus-visible:shadow-none text-[16px] text-[var(--text-1)] placeholder:text-[var(--text-4)] py-1.5"
        />

        <div className="flex items-center gap-2 flex-wrap">
          <DropdownMenu>
            <DropdownMenuTrigger className="inline-flex items-center gap-1.5 h-[30px] px-2.5 border border-white/[0.09] rounded-[8px] bg-transparent hover:bg-white/[0.06] text-[12.5px] text-[#c8c8cd] cursor-pointer transition-colors">
              <Folder size={13} strokeWidth={1.8} />
              <span>{selectedCategory ? selectedCategory.name : "All categories"}</span>
              <ChevronDown size={11} strokeWidth={2.2} />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              className="w-52 bg-[var(--bg-raised)] border-[var(--border-strong)]"
            >
              <DropdownMenuItem
                onClick={() => {
                  setScope("");
                  if (query.trim()) navigateSearch(query, "");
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
                    if (query.trim()) navigateSearch(query, cat.slug);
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
                  : "border-white/[0.09] text-[#c8c8cd] hover:bg-white/[0.06] cursor-pointer"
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

          <kbd className="hidden sm:inline font-mono text-[11px] text-[var(--text-4)]">
            ↵ to search
          </kbd>

          <button
            type="submit"
            disabled={isPending}
            aria-label="Search"
            className="w-[34px] h-[34px] rounded-[10px] border-0 bg-[var(--accent)] text-[var(--bg-app)] flex items-center justify-center cursor-pointer hover:-translate-y-px transition-transform disabled:opacity-60"
          >
            <ArrowRight size={16} strokeWidth={2.3} />
          </button>
        </div>
      </form>

      {/* Example query chips */}
      <div className="max-w-[760px] mx-auto mt-3.5 flex flex-wrap gap-2 justify-center">
        {EXAMPLE_QUERIES.map((ex) => (
          <button
            key={ex.label}
            type="button"
            onClick={() => {
              setQuery(ex.label);
              navigateSearch(ex.label, scope);
            }}
            className="inline-flex items-center gap-[7px] h-8 px-[13px] pl-[11px] rounded-full bg-[var(--bg-card)] border border-white/[0.08] hover:bg-[var(--bg-hover)] hover:border-white/[0.16] text-[13px] text-[#c8c8cd] hover:text-[var(--text-1)] transition-colors cursor-pointer"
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

      {/* Results OR Default Home Sections */}
      {hasQuery ? (
        <section
          aria-label="Search results"
          className="max-w-[880px] mx-auto mt-12 flex flex-col gap-4"
        >
          <div className="flex items-baseline gap-2.5 flex-wrap">
            <h2 className="m-0 text-[15px] font-semibold text-[var(--text-1)]">
              {initialResult.items.length}{" "}
              {initialResult.items.length === 1 ? "match" : "matches"}
            </h2>
            <span className="text-[12.5px] text-[var(--text-3)]">
              {initialResult.degraded ? "keyword only" : "keyword + semantic"}
            </span>
            <span className="flex-1" />
            <button
              type="button"
              onClick={handleClear}
              className="h-7 px-2.5 rounded-[7px] bg-transparent hover:bg-white/[0.06] text-[12.5px] text-[var(--text-2)] cursor-pointer transition-colors"
            >
              Clear
            </button>
          </div>

          {showExplainSwitch && initialResult.items.length > 0 && (
            <>
              {explainError ? (
                <p className="m-0 text-[12.5px] text-[var(--text-3)]">
                  Couldn&apos;t generate an explanation
                </p>
              ) : isExplaining || explainSummary ? (
                <div className="bg-[var(--bg-raised)] border border-[rgba(139,140,248,0.24)] rounded-[14px] px-[18px] py-4 flex flex-col gap-2">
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
                      <div className="h-3.5 w-11/12 rounded bg-white/[0.07] animate-pulse" />
                      <div className="h-3.5 w-4/5 rounded bg-white/[0.07] animate-pulse" />
                    </div>
                  )}
                </div>
              ) : null}
            </>
          )}

          {initialResult.items.length === 0 ? (
            <div className="rounded-[12px] bg-[var(--bg-card)] border border-[var(--border)] p-8 text-center">
              <p className="m-0 text-[14px] text-[var(--text-2)]">
                No matches found for &ldquo;{initialQuery}&rdquo;.
              </p>
              <p className="mt-1.5 mb-0 text-[13px] text-[var(--text-3)]">
                Try fewer words or clear the category filter.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {initialResult.items.map((item) => {
                const mono =
                  item.title
                    .replace(/[^A-Za-z0-9]/g, "")
                    .charAt(0)
                    .toUpperCase() || "?";
                const detailHref =
                  item.hasContent || !item.url
                    ? `/prompts?p=${encodeURIComponent(item.id)}`
                    : `/library?b=${encodeURIComponent(item.id)}`;

                return (
                  <div
                    key={item.id}
                    className="group relative flex items-start gap-3.5 px-4 py-3.5 rounded-[12px] bg-[var(--bg-card)] border border-[var(--border)] hover:bg-[#252529] hover:border-white/[0.13] hover:-translate-y-0.5 transition-all"
                  >
                    <button
                      type="button"
                      onClick={() => handleResultClick(item)}
                      className="flex-1 min-w-0 flex items-start gap-3.5 text-left bg-transparent border-0 p-0 cursor-pointer"
                    >
                      <span className="w-9 h-9 shrink-0 rounded-[10px] bg-[var(--bg-chip)] border border-white/[0.06] flex items-center justify-center text-[14px] font-semibold text-[var(--text-1)]">
                        {mono}
                      </span>

                      <div className="flex-1 min-w-0 flex flex-col gap-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[14.5px] font-medium text-[var(--text-1)]">
                            {item.title}
                          </span>
                          <span className="text-[12.5px] text-[var(--text-3)]">
                            {item.kindName}
                            {item.domain ? ` · ${item.domain}` : ""}
                          </span>
                          {item.visibility === "pro" && (
                            <span className="text-[10.5px] font-semibold px-1.5 py-px rounded-[4px] bg-[rgba(139,140,248,0.16)] text-[var(--accent-text)]">
                              PRO
                            </span>
                          )}
                        </div>

                        {showExplainSwitch && whyById[item.id] ? (
                          <p className="m-0 text-[13.5px] leading-[1.5] text-[#c8c8cd]">
                            {whyById[item.id]}
                          </p>
                        ) : (
                          item.description && (
                            <p className="m-0 text-[13px] leading-[1.45] text-[var(--text-2)] line-clamp-1">
                              {item.description}
                            </p>
                          )
                        )}

                        {item.categoryBreadcrumb && (
                          <span className="flex items-center gap-1.5 text-[12px] text-[var(--text-3)]">
                            <DynamicIcon
                              name={item.categoryIcon}
                              size={12}
                              strokeWidth={1.9}
                              style={{
                                color: item.categoryColor ?? "var(--text-3)",
                              }}
                              className="shrink-0"
                            />
                            <span>{item.categoryBreadcrumb}</span>
                          </span>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                      <Link
                        href={detailHref}
                        aria-label={`Details for ${item.title}`}
                        title="View details"
                        className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[var(--text-3)] hover:text-[var(--text-1)] hover:bg-white/[0.08] transition-colors"
                      >
                        <Info size={14} strokeWidth={1.8} />
                      </Link>
                      {item.url && !item.hasContent && (
                        <button
                          type="button"
                          onClick={() => handleResultClick(item)}
                          aria-label={`Open ${item.title}`}
                          title="Open site"
                          className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[var(--text-3)] hover:text-[var(--text-1)] hover:bg-white/[0.08] transition-colors cursor-pointer"
                        >
                          <ExternalLink size={14} strokeWidth={1.8} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <>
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
                className="text-[13px] text-[var(--accent-text)] hover:text-[#e0e0fd] no-underline"
              >
                View library →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {data.recent.map((b) => (
                <Link
                  key={b.id}
                  href={`/library?b=${encodeURIComponent(b.id)}`}
                  className="flex flex-col rounded-[14px] overflow-hidden bg-[var(--bg-card)] border border-[var(--border)] hover:bg-[#252529] hover:border-white/[0.13] hover:-translate-y-0.5 transition-all no-underline text-inherit"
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
                  className="flex flex-col gap-3 p-4 rounded-[14px] bg-[var(--bg-card)] border border-[var(--border)] hover:bg-[#252529] hover:border-white/[0.13] hover:-translate-y-0.5 transition-all no-underline text-inherit"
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
        </>
      )}
    </div>
  );
}
