"use client";

import { useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import { DynamicIcon } from "@/components/shell/DynamicIcon";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { ManageCategoryOption } from "@/lib/queries/manage";
import { cn } from "@/lib/utils";

type CategoryCommandPopoverProps = {
  categories: ManageCategoryOption[];
  onSelect: (categoryId: string | null) => void;
  placeholder?: string;
  allowUncategorized?: boolean;
  selectedId?: string | null;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  side?: "top" | "bottom";
  align?: "start" | "center" | "end";
  trigger: React.ReactElement;
};

function orderCategoriesTree(categories: ManageCategoryOption[]) {
  const byParent = new Map<string | null, ManageCategoryOption[]>();
  for (const cat of categories) {
    const key = cat.parentId ?? null;
    const list = byParent.get(key);
    if (list) list.push(cat);
    else byParent.set(key, [cat]);
  }

  const ordered: ManageCategoryOption[] = [];
  const visit = (parentId: string | null) => {
    const children = byParent.get(parentId) ?? [];
    for (const child of children) {
      ordered.push(child);
      visit(child.id);
    }
  };
  visit(null);

  if (ordered.length < categories.length) {
    const seen = new Set(ordered.map((c) => c.id));
    for (const cat of categories) {
      if (!seen.has(cat.id)) ordered.push(cat);
    }
  }
  return ordered;
}

export function CategoryCommandPopover({
  categories,
  onSelect,
  placeholder = "Move to…",
  allowUncategorized = false,
  selectedId,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  side = "bottom",
  align = "start",
  trigger,
}: CategoryCommandPopoverProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [query, setQuery] = useState("");

  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = (next: boolean) => {
    if (!next) setQuery("");
    if (isControlled) {
      controlledOnOpenChange?.(next);
    } else {
      setInternalOpen(next);
    }
  };

  const ordered = useMemo(() => orderCategoriesTree(categories), [categories]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ordered;
    return ordered.filter(
      (c) =>
        c.name.toLowerCase().includes(q) || c.path.toLowerCase().includes(q)
    );
  }, [ordered, query]);

  const libraryCats = useMemo(
    () => filtered.filter((c) => c.scope === "library"),
    [filtered]
  );
  const promptCats = useMemo(
    () => filtered.filter((c) => c.scope === "prompts"),
    [filtered]
  );

  const handlePick = (id: string | null) => {
    setOpen(false);
    onSelect(id);
  };

  const renderItem = (c: ManageCategoryOption) => {
    const isTop = c.depth === 1;
    const isSelected = selectedId === c.id;
    const indentPx = c.depth === 1 ? 8 : c.depth === 2 ? 31 : 46;

    return (
      <button
        key={c.id}
        type="button"
        onClick={() => handlePick(c.id)}
        style={{ paddingLeft: `${indentPx}px` }}
        className={cn(
          "flex w-full items-center gap-[9px] h-[30px] pr-2 rounded-[7px] text-left text-[13px] transition-colors cursor-pointer",
          "hover:bg-[rgba(255,255,255,0.05)]",
          isTop ? "text-[var(--text-nav)]" : "text-[var(--text-body)]",
          isSelected && "bg-[var(--accent-soft)] text-[var(--accent-text)]"
        )}
      >
        {isTop && (
          <DynamicIcon
            name={c.topIcon}
            className="size-[14px] shrink-0"
            style={{ color: c.topColor ?? "var(--text-3)" }}
          />
        )}
        <span className="flex-1 truncate">{c.name}</span>
        {isSelected && <Check className="size-3.5 shrink-0 text-[var(--accent)]" />}
      </button>
    );
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={trigger} />
      <PopoverContent
        side={side}
        align={align}
        sideOffset={8}
        className="w-[300px] p-1.5 bg-[var(--bg-raised)] border-[var(--border-strong)] rounded-[12px] shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)]"
      >
        <div className="flex items-center gap-2 h-[34px] px-2 mb-1 border-b border-[var(--border)] text-[var(--text-4)]">
          <Search className="size-[13px] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            autoFocus
            className="flex-1 min-w-0 bg-transparent border-0 outline-none text-[13px] text-[var(--text-1)] placeholder:text-[var(--text-4)]"
          />
        </div>

        <div className="max-h-[280px] overflow-y-auto flex flex-col gap-[1px]">
          {allowUncategorized && !query.trim() && (
            <button
              type="button"
              onClick={() => handlePick(null)}
              className="flex w-full items-center gap-2 h-[30px] px-2 rounded-[7px] text-left text-[13px] text-[var(--text-3)] hover:bg-[rgba(255,255,255,0.05)] cursor-pointer"
            >
              <span>Uncategorized</span>
            </button>
          )}

          {libraryCats.length > 0 && (
            <>
              {promptCats.length > 0 && (
                <div className="px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-[var(--text-4)]">
                  Library
                </div>
              )}
              {libraryCats.map(renderItem)}
            </>
          )}

          {promptCats.length > 0 && (
            <>
              <div className="mt-1 px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-[var(--text-4)]">
                Prompt groups
              </div>
              {promptCats.map(renderItem)}
            </>
          )}

          {filtered.length === 0 && (
            <div className="py-6 text-center text-[12.5px] text-[var(--text-4)]">
              No matching categories
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
