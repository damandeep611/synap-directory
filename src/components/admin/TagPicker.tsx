"use client";

import { useMemo, useRef, useState } from "react";
import { Command as CommandPrimitive } from "cmdk";
import { X } from "lucide-react";
import type { QuickAddTag } from "@/lib/queries/quick-add";
import { normaliseTag } from "@/lib/tags";

type TagPickerProps = {
  value: string[];
  onChange: (next: string[]) => void;
  allTags: QuickAddTag[];
  recentTagSlugs: string[];
  suggestedTags?: string[];
  similarTags?: string[];
};

export function TagPicker({
  value,
  onChange,
  allTags,
  recentTagSlugs,
  suggestedTags = [],
  similarTags = [],
}: TagPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedSet = useMemo(() => new Set(value), [value]);
  const normalisedQuery = normaliseTag(query);

  const tagBySlug = useMemo(
    () => new Map(allTags.map((t) => [t.slug, t])),
    [allTags]
  );

  const availableSuggested = useMemo(() => {
    const q = query.trim().toLowerCase();
    return suggestedTags.filter(
      (slug) => !selectedSet.has(slug) && (!q || slug.includes(q))
    );
  }, [suggestedTags, selectedSet, query]);

  const suggestedSet = useMemo(
    () => new Set(availableSuggested),
    [availableSuggested]
  );

  const availableSimilar = useMemo(() => {
    const q = query.trim().toLowerCase();
    return similarTags.filter(
      (slug) =>
        !selectedSet.has(slug) &&
        !suggestedSet.has(slug) &&
        (!q || slug.includes(q))
    );
  }, [similarTags, selectedSet, suggestedSet, query]);

  const similarSet = useMemo(
    () => new Set(availableSimilar),
    [availableSimilar]
  );

  const availableRecent = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recentTagSlugs
      .filter(
        (slug) =>
          !selectedSet.has(slug) &&
          !suggestedSet.has(slug) &&
          !similarSet.has(slug) &&
          (!q || slug.includes(q))
      )
      .map((slug) => tagBySlug.get(slug))
      .filter((t): t is QuickAddTag => Boolean(t));
  }, [recentTagSlugs, selectedSet, suggestedSet, similarSet, query, tagBySlug]);

  const recentSet = useMemo(
    () => new Set(availableRecent.map((t) => t.slug)),
    [availableRecent]
  );

  const availableAll = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allTags.filter(
      (t) =>
        !selectedSet.has(t.slug) &&
        !suggestedSet.has(t.slug) &&
        !similarSet.has(t.slug) &&
        !recentSet.has(t.slug) &&
        (!q || t.slug.includes(q) || t.name.toLowerCase().includes(q))
    );
  }, [allTags, selectedSet, suggestedSet, similarSet, recentSet, query]);

  const addTag = (raw: string) => {
    const slug = normaliseTag(raw);
    if (!slug || selectedSet.has(slug)) {
      setQuery("");
      return;
    }
    onChange([...value, slug]);
    setQuery("");
    inputRef.current?.focus();
  };

  const removeTag = (slug: string) => {
    onChange(value.filter((t) => t !== slug));
    inputRef.current?.focus();
  };

  const canCreate =
    normalisedQuery.length > 0 && !selectedSet.has(normalisedQuery);

  return (
    <div
      ref={containerRef}
      className="relative"
      onBlur={(e) => {
        if (!containerRef.current?.contains(e.relatedTarget as Node | null)) {
          setOpen(false);
        }
      }}
    >
      <CommandPrimitive shouldFilter={false} loop>
        <div
          onClick={() => {
            setOpen(true);
            inputRef.current?.focus();
          }}
          className={`flex items-center gap-1 flex-wrap min-h-8 px-1.5 py-[3px] rounded-[8px] border transition-colors cursor-text ${
            open
              ? "border-[rgba(139,140,248,0.55)] shadow-[0_0_0_3px_rgba(139,140,248,0.12)]"
              : "border-white/[0.08] hover:border-white/[0.14]"
          }`}
        >
          {value.map((slug) => (
            <span
              key={slug}
              className="inline-flex items-center gap-0.5 h-[22px] pl-[7px] pr-0.5 rounded-[5px] bg-[var(--bg-chip)] text-[12.5px] text-[var(--text-1)]"
            >
              <span>{slug}</span>
              <button
                type="button"
                aria-label={`Remove ${slug}`}
                onClick={(e) => {
                  e.stopPropagation();
                  removeTag(slug);
                }}
                className="w-4 h-4 flex items-center justify-center rounded-[4px] border-0 bg-transparent text-[var(--text-3)] hover:text-[var(--text-1)] hover:bg-white/[0.08] cursor-pointer"
              >
                <X size={10} strokeWidth={2.6} />
              </button>
            </span>
          ))}

          <CommandPrimitive.Input
            ref={inputRef}
            aria-label="Add tag"
            value={query}
            onValueChange={(v) => {
              setQuery(v);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && open) {
                e.preventDefault();
                e.stopPropagation();
                setOpen(false);
                return;
              }
              if (e.key === "Backspace" && query === "" && value.length > 0) {
                e.preventDefault();
                removeTag(value[value.length - 1]);
                return;
              }
              if (e.key === "Enter" && e.shiftKey && canCreate) {
                e.preventDefault();
                e.stopPropagation();
                addTag(normalisedQuery);
              }
            }}
            placeholder={value.length === 0 ? "Add tags…" : ""}
            className="flex-1 min-w-[80px] h-[22px] pl-1 bg-transparent border-0 outline-none focus-visible:shadow-none text-[13px] text-[var(--text-1)] placeholder:text-[var(--text-4)]"
          />
        </div>

        {open &&
          (availableSuggested.length > 0 ||
            availableSimilar.length > 0 ||
            availableRecent.length > 0 ||
            availableAll.length > 0 ||
            canCreate) && (
            <div className="absolute z-50 top-[calc(100%+6px)] left-0 w-[280px] max-w-full p-[5px] bg-[var(--bg-hover)] border border-white/[0.1] rounded-[10px] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.85)]">
              <CommandPrimitive.List className="max-h-[220px] overflow-y-auto custom-scrollbar">
                {availableSuggested.length > 0 && (
                  <CommandPrimitive.Group
                    heading="Suggested"
                    className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-[var(--text-4)]"
                  >
                    {availableSuggested.map((slug) => (
                      <CommandPrimitive.Item
                        key={`sug-${slug}`}
                        value={slug}
                        onSelect={() => addTag(slug)}
                        className="flex items-center gap-2 h-[30px] px-2 rounded-[6px] text-[13px] text-[var(--text-1)] cursor-pointer data-[selected=true]:bg-white/[0.07]"
                      >
                        <span className="flex-1 truncate">{slug}</span>
                        <span className="text-[11.5px] text-[var(--accent-text)]">
                          suggested
                        </span>
                      </CommandPrimitive.Item>
                    ))}
                  </CommandPrimitive.Group>
                )}

                {availableSimilar.length > 0 && (
                  <CommandPrimitive.Group
                    heading="From similar bookmarks"
                    className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-[var(--text-4)]"
                  >
                    {availableSimilar.map((slug) => (
                      <CommandPrimitive.Item
                        key={`sim-${slug}`}
                        value={slug}
                        onSelect={() => addTag(slug)}
                        className="flex items-center gap-2 h-[30px] px-2 rounded-[6px] text-[13px] text-[var(--text-1)] cursor-pointer data-[selected=true]:bg-white/[0.07]"
                      >
                        <span className="flex-1 truncate">{slug}</span>
                        <span className="text-[11.5px] text-[var(--accent-text)]">
                          similar
                        </span>
                      </CommandPrimitive.Item>
                    ))}
                  </CommandPrimitive.Group>
                )}

                {availableRecent.length > 0 && (
                  <CommandPrimitive.Group
                    heading="Recent"
                    className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-[var(--text-4)]"
                  >
                    {availableRecent.map((tag) => (
                      <CommandPrimitive.Item
                        key={`rec-${tag.id}`}
                        value={tag.slug}
                        onSelect={() => addTag(tag.slug)}
                        className="flex items-center gap-2 h-[30px] px-2 rounded-[6px] text-[13px] text-[var(--text-1)] cursor-pointer data-[selected=true]:bg-white/[0.07]"
                      >
                        <span className="flex-1 truncate">{tag.slug}</span>
                        <span className="text-[11.5px] text-[var(--text-4)]">
                          used {tag.count}×
                        </span>
                      </CommandPrimitive.Item>
                    ))}
                  </CommandPrimitive.Group>
                )}

                {availableAll.length > 0 && (
                  <CommandPrimitive.Group
                    heading="All tags"
                    className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-[var(--text-4)]"
                  >
                    {availableAll.slice(0, 30).map((tag) => (
                      <CommandPrimitive.Item
                        key={tag.id}
                        value={tag.slug}
                        onSelect={() => addTag(tag.slug)}
                        className="flex items-center gap-2 h-[30px] px-2 rounded-[6px] text-[13px] text-[var(--text-1)] cursor-pointer data-[selected=true]:bg-white/[0.07]"
                      >
                        <span className="flex-1 truncate">{tag.slug}</span>
                        <span className="text-[11.5px] text-[var(--text-4)]">
                          used {tag.count}×
                        </span>
                      </CommandPrimitive.Item>
                    ))}
                  </CommandPrimitive.Group>
                )}
              </CommandPrimitive.List>

              {canCreate && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    addTag(normalisedQuery);
                  }}
                  className="w-full flex items-center gap-2 h-[30px] px-2 mt-1 border-0 border-t border-white/[0.06] bg-transparent hover:bg-white/[0.07] rounded-b-[6px] text-[12.5px] text-[var(--text-2)] cursor-pointer text-left"
                >
                  <span className="flex-1 truncate">
                    Create{" "}
                    <span className="text-[var(--text-1)] font-medium">
                      {normalisedQuery}
                    </span>
                  </span>
                  <kbd className="font-mono text-[10.5px] text-[var(--text-4)]">
                    ⇧↵
                  </kbd>
                </button>
              )}
            </div>
          )}
      </CommandPrimitive>
    </div>
  );
}
