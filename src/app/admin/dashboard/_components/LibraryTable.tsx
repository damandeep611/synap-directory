import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { pillClass } from "@/components/ui/Pill";
import type { LibraryFilter, LibraryRow } from "@/server/queries/admin";
import type { SectionDTO } from "@/lib/types";
import LibraryRowActions from "./LibraryRowActions";

const KIND_LABEL = { tool: "Tool", article: "Article", post: "Prompt" } as const;

function dashboardHref(params: Record<string, string | number | undefined>) {
  const qs = new URLSearchParams({ tab: "resources" });
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "" && v !== 1 && v !== "all") qs.set(k, String(v));
  return `/admin/dashboard?${qs.toString()}`;
}

export default function LibraryTable({
  rows,
  total,
  unsorted,
  page,
  pageSize,
  filter,
  sections,
}: {
  rows: LibraryRow[];
  total: number;
  unsorted: number;
  page: number;
  pageSize: number;
  filter: LibraryFilter;
  sections: SectionDTO[];
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold">Library</h2>
          <p className="text-[13px] text-zinc-500">{total.toLocaleString()} {filter === "unsorted" ? "unsorted" : "live"} items</p>
        </div>
        <div className="flex gap-2">
          <Link href={dashboardHref({})} className={pillClass(filter === "all", true)}>
            All
          </Link>
          <Link href={dashboardHref({ filter: "unsorted" })} className={pillClass(filter === "unsorted", true)}>
            Unsorted <span className="tabular-nums opacity-70">{unsorted}</span>
          </Link>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState title={filter === "unsorted" ? "Nothing unsorted" : "No resources yet"} />
      ) : (
        <div className="custom-scrollbar overflow-x-auto rounded-xl border border-white/10 bg-surface">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-b border-white/[0.06] bg-white/[0.02]">
                {["Resource", "Type", "Added", "Category / actions"].map((h, i) => (
                  <th key={h} scope="col" className={`px-4 py-3 text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-500 ${i === 3 ? "text-right" : ""}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {rows.map((row) => {
                const href = row.kind === "post" ? `/md/${row.id}` : row.url;
                return (
                  <tr key={row.id} className="hover:bg-white/[0.02]">
                    <td className="max-w-md px-4 py-3">
                      <p className="truncate text-[13px] font-medium text-white">{row.title}</p>
                      {href && (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-0.5 flex items-center gap-1.5 text-[12px] text-zinc-500 hover:text-zinc-300"
                        >
                          <ExternalLink className="size-3 shrink-0" aria-hidden />
                          <span className="truncate">{href}</span>
                        </a>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge>{KIND_LABEL[row.kind]}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[12px] tabular-nums text-zinc-500">
                      {new Date(row.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
                    </td>
                    <td className="px-4 py-3">
                      <LibraryRowActions
                        bookmarkId={row.id}
                        categoryId={row.categoryId}
                        isPost={row.kind === "post"}
                        title={row.title}
                        sections={sections}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <nav aria-label="Library pages" className="flex items-center justify-center gap-2">
          {page > 1 && (
            <Link href={dashboardHref({ filter, page: page - 1 })} className={pillClass(false, true)}>
              Previous
            </Link>
          )}
          <span className="text-[13px] text-zinc-500">
            Page {page} of {pages}
          </span>
          {page < pages && (
            <Link href={dashboardHref({ filter, page: page + 1 })} className={pillClass(false, true)}>
              Next
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
