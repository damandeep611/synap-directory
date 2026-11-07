"use client";

import { useMemo, useState } from "react";
import { Loader2, Plus, Search, Tag as TagIcon, X } from "lucide-react";
import type { TagDTO } from "@/lib/types";

export default function TagManager({
  availableTags,
  selectedTagIds,
  onToggleTag,
  onCreateTag,
  disabled,
}: {
  availableTags: TagDTO[];
  selectedTagIds: string[];
  onToggleTag: (id: string) => void;
  onCreateTag: (name: string) => Promise<void>;
  disabled?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);

  const q = query.trim().toLowerCase();
  const exact = availableTags.find((t) => t.name.toLowerCase() === q);
  const selected = availableTags.filter((t) => selectedTagIds.includes(t.id));
  const unselected = useMemo(
    () => availableTags.filter((t) => !selectedTagIds.includes(t.id) && (!q || t.name.toLowerCase().includes(q))),
    [availableTags, selectedTagIds, q],
  );

  async function create() {
    if (!q || exact) return;
    setCreating(true);
    await onCreateTag(query.trim());
    setCreating(false);
    setQuery("");
  }

  return (
    <div className="space-y-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-500">
          <TagIcon className="size-3" aria-hidden /> Tags
        </span>
        <span className="text-[12px] text-zinc-500">{selected.length} selected</span>
      </div>

      {disabled ? (
        <p className="text-[13px] text-zinc-500">Pick a category to manage its tags.</p>
      ) : (
        <>
          <div className="flex min-h-8 flex-wrap gap-1.5">
            {selected.length === 0 ? (
              <p className="text-[13px] text-zinc-500">No tags selected</p>
            ) : (
              selected.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onToggleTag(t.id)}
                  aria-label={`Remove tag ${t.name}`}
                  className="flex items-center gap-1 rounded-full border border-amber-400/25 bg-amber-500/10 py-1 pl-3 pr-2 text-[12px] font-medium text-amber-200 transition-colors hover:border-red-500/25 hover:bg-red-500/10 hover:text-red-300"
                >
                  {t.name} <X className="size-3" aria-hidden />
                </button>
              ))
            )}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-zinc-500" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                if (exact) {
                  if (!selectedTagIds.includes(exact.id)) onToggleTag(exact.id);
                  setQuery("");
                } else {
                  void create();
                }
              }}
              maxLength={40}
              placeholder="Search or create a tag…"
              aria-label="Search or create a tag"
              className="w-full rounded-xl border border-white/10 bg-zinc-900/90 py-2 pl-9 pr-24 text-[13px] text-white placeholder:text-zinc-500 focus:border-white/25 focus:outline-none"
            />
            {q && !exact && (
              <button
                type="button"
                onClick={create}
                disabled={creating}
                className="absolute right-1.5 top-1/2 flex h-7 -translate-y-1/2 items-center gap-1 rounded-lg bg-white/10 px-2.5 text-[12px] font-medium hover:bg-white/20"
              >
                {creating ? <Loader2 className="size-3 animate-spin" aria-hidden /> : <Plus className="size-3" aria-hidden />}
                Create
              </button>
            )}
          </div>

          <div className="custom-scrollbar flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
            {unselected.length === 0 ? (
              <p className="w-full py-2 text-center text-[12px] text-zinc-500">{q ? "No matching tags" : "No other tags"}</p>
            ) : (
              unselected.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onToggleTag(t.id)}
                  className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[12px] font-medium text-zinc-400 transition-colors hover:border-white/20 hover:text-white"
                >
                  {t.name}
                </button>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
