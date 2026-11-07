"use client";

import { useMemo, useState } from "react";
import { X } from "lucide-react";
import ResourceCard from "./ResourceCard";
import { PillButton } from "@/components/ui/Pill";
import { EmptyState } from "@/components/ui/EmptyState";
import type { ResourceDTO, TagDTO } from "@/lib/types";

/** Category grid with instant client-side multi-tag (AND) filtering. */
export default function ResourceFeed({ resources, availableTags }: { resources: ResourceDTO[]; availableTags: TagDTO[] }) {
  const [selected, setSelected] = useState<string[]>([]);

  const filtered = useMemo(() => {
    if (selected.length === 0) return resources;
    return resources.filter((r) => selected.every((id) => r.tags.some((t) => t.id === id)));
  }, [resources, selected]);

  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <div>
      {availableTags.length > 0 && (
        <div className="sticky top-0 z-30 -mx-4 mb-6 border-b border-white/[0.06] bg-black/80 px-4 backdrop-blur-xl sm:-mx-6 sm:px-6">
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto py-2.5" role="group" aria-label="Filter by tag">
            <PillButton active={selected.length === 0} onClick={() => setSelected([])}>
              All
            </PillButton>
            {availableTags.map((tag) => (
              <PillButton key={tag.id} active={selected.includes(tag.id)} onClick={() => toggle(tag.id)}>
                {tag.name}
              </PillButton>
            ))}
            {selected.length > 0 && (
              <button
                type="button"
                onClick={() => setSelected([])}
                aria-label="Clear filters"
                className="ml-1 flex size-7 shrink-0 items-center justify-center rounded-full border border-white/10 bg-zinc-900 text-zinc-400 transition-colors hover:text-white"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((r) => (
            <ResourceCard key={r.id} resource={r} />
          ))}
        </div>
      ) : (
        <EmptyState title="No resources match the selected tags" />
      )}
    </div>
  );
}
