import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Terminal } from "lucide-react";
import PromptCard from "@/components/PromptCard";
import PromptSearch from "@/components/PromptSearch";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { pillClass } from "@/components/ui/Pill";
import { getPrompts } from "@/server/queries/public";

export const metadata: Metadata = { title: "Prompt Base" };

type Props = { searchParams: Promise<{ q?: string; page?: string }> };

export default async function PromptsPage({ searchParams }: Props) {
  const { q, page: pageParam } = await searchParams;
  const page = Math.max(1, Math.min(1000, Number.parseInt(pageParam ?? "1", 10) || 1));
  const { prompts, hasMore } = await getPrompts(q, page);

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return qs ? `/prompts?${qs}` : "/prompts";
  };

  return (
    <div className="min-h-full pb-24">
      <PageHeader
        eyebrow="System Core"
        title="Prompt Base"
        description="System rules, prompts and markdown notes. Copy any of them in one click."
      />

      <div className="space-y-6 px-4 sm:px-6">
        <Suspense fallback={<div className="h-10 w-full max-w-xl animate-pulse rounded-xl bg-white/5" />}>
          <PromptSearch />
        </Suspense>

        {prompts.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {prompts.map((p) => (
              <PromptCard key={p.id} prompt={p} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Terminal className="size-5" />}
            title={q ? `No prompts match "${q}"` : "No prompts yet"}
          />
        )}

        {(page > 1 || hasMore) && (
          <nav aria-label="Pagination" className="flex items-center justify-center gap-2 pt-4">
            {page > 1 && (
              <Link href={pageHref(page - 1)} className={pillClass(false)}>
                Previous
              </Link>
            )}
            <span className="px-2 text-[13px] text-zinc-500">Page {page}</span>
            {hasMore && (
              <Link href={pageHref(page + 1)} className={pillClass(false)}>
                Next
              </Link>
            )}
          </nav>
        )}
      </div>
    </div>
  );
}
