"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, Inbox, X } from "lucide-react";
import { toast } from "sonner";
import { useQuickAdd } from "@/components/admin/QuickAddProvider";
import {
  approveSuggestion,
  rejectSuggestion,
} from "@/lib/actions/suggestions";
import { formatAddedLong } from "@/lib/format";
import type { ManageSuggestionRow } from "@/lib/queries/manage";
import { cn } from "@/lib/utils";

type ManageSuggestionsProps = {
  suggestions: ManageSuggestionRow[];
};

export function ManageSuggestions({ suggestions }: ManageSuggestionsProps) {
  const router = useRouter();
  const quickAdd = useQuickAdd();
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const [busyId, setBusyId] = useState<string | null>(null);

  const pendingCount = useMemo(
    () => suggestions.filter((s) => s.status === "pending").length,
    [suggestions]
  );

  const visible = useMemo(() => {
    if (filter === "pending") {
      return suggestions.filter((s) => s.status === "pending");
    }
    return suggestions;
  }, [suggestions, filter]);

  const handleApprove = (s: ManageSuggestionRow) => {
    quickAdd?.openAdd({
      defaultUrl: s.url,
      defaultNotes: s.note ?? "",
      onSaved: async () => {
        await approveSuggestion(s.id);
        router.refresh();
      },
    });
  };

  const handleReject = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    try {
      await rejectSuggestion(id);
      toast.success("Suggestion rejected");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to reject suggestion"
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col">
      {/* Filter bar */}
      <div className="flex items-center gap-2 px-6 md:px-8 pt-3.5">
        <div className="inline-flex items-center p-0.5 rounded-[8px] bg-[var(--bg-raised)] border border-[var(--border)]">
          <button
            type="button"
            onClick={() => setFilter("pending")}
            className={cn(
              "h-[26px] px-2.5 rounded-[6px] text-[12.5px] transition-colors cursor-pointer",
              filter === "pending"
                ? "bg-[var(--bg-hover)] text-[var(--text-1)] font-medium"
                : "text-[var(--text-3)] hover:text-[var(--text-2)]"
            )}
          >
            Pending ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={cn(
              "h-[26px] px-2.5 rounded-[6px] text-[12.5px] transition-colors cursor-pointer",
              filter === "all"
                ? "bg-[var(--bg-hover)] text-[var(--text-1)] font-medium"
                : "text-[var(--text-3)] hover:text-[var(--text-2)]"
            )}
          >
            All ({suggestions.length})
          </button>
        </div>
      </div>

      {/* List */}
      <div className="px-6 md:px-8 pt-4">
        {visible.length === 0 ? (
          <div className="py-12 px-6 rounded-[12px] border border-[var(--border)] bg-[var(--bg-card)]/50 flex flex-col items-center justify-center gap-2 text-center">
            <Inbox size={20} strokeWidth={1.7} className="text-[var(--text-4)]" />
            <p className="text-[13.5px] text-[var(--text-3)]">
              {filter === "pending"
                ? "No pending suggestions."
                : "No suggestions yet."}
            </p>
          </div>
        ) : (
          <div className="rounded-[12px] border border-[var(--border)] overflow-hidden divide-y divide-[var(--border)]">
            {visible.map((s) => (
              <div
                key={s.id}
                className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3.5 bg-[var(--bg-card)]/40 hover:bg-[var(--bg-hover)]/40 transition-colors"
              >
                <div className="flex-1 min-w-0 flex flex-col gap-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[13.5px] font-mono text-[var(--text-1)] hover:text-[var(--accent-text)] truncate no-underline"
                    >
                      <span className="truncate">{s.url}</span>
                      <ExternalLink
                        size={12}
                        strokeWidth={1.9}
                        className="shrink-0 text-[var(--text-4)]"
                      />
                    </a>
                    {filter === "all" && (
                      <span
                        className={cn(
                          "shrink-0 px-1.5 py-0.5 rounded-[5px] text-[11px] font-medium capitalize",
                          s.status === "pending" &&
                            "bg-[color-mix(in_srgb,var(--warn)_14%,transparent)] text-[var(--warn)]",
                          s.status === "approved" &&
                            "bg-[color-mix(in_srgb,var(--success)_14%,transparent)] text-[var(--success)]",
                          s.status === "rejected" &&
                            "bg-[var(--bg-chip)] text-[var(--text-4)]"
                        )}
                      >
                        {s.status}
                      </span>
                    )}
                  </div>

                  {s.note && (
                    <p className="text-[13px] text-[var(--text-2)] leading-[1.45] break-words">
                      {s.note}
                    </p>
                  )}

                  <div className="flex items-center gap-2 text-[12px] text-[var(--text-4)]">
                    <span>{formatAddedLong(s.createdAt)}</span>
                    {s.email && (
                      <>
                        <span>·</span>
                        <span className="truncate">{s.email}</span>
                      </>
                    )}
                  </div>
                </div>

                {s.status === "pending" && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleApprove(s)}
                      disabled={busyId === s.id}
                      className="inline-flex items-center gap-1.5 h-[30px] px-3 rounded-[8px] bg-[var(--text-1)] text-[var(--bg-app)] text-[12.5px] font-medium hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
                    >
                      <Check size={13} strokeWidth={2.2} />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleReject(s.id)}
                      disabled={busyId === s.id}
                      className="inline-flex items-center gap-1.5 h-[30px] px-2.5 rounded-[8px] border border-[var(--border-strong)] text-[12.5px] text-[var(--text-3)] hover:text-[var(--danger)] hover:border-[color-mix(in_srgb,var(--danger)_35%,transparent)] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <X size={13} strokeWidth={2} />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
