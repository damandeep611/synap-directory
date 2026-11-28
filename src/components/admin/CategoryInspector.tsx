"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, icons, Search } from "lucide-react";
import { toast } from "sonner";
import { DynamicIcon } from "@/components/shell/DynamicIcon";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { updateCategory } from "@/lib/actions/taxonomy";
import type { CategoryScope, TaxonomyCategory } from "@/lib/queries/taxonomy";

export const COMMON_CATEGORY_ICONS = [
  "pen-tool",
  "layout-template",
  "database",
  "cpu",
  "zap",
  "book-open",
  "globe",
  "image",
  "terminal",
  "shield",
  "video",
  "package",
] as const;

export const CATEGORY_SWATCHES = [
  { token: "var(--cat-rose)", hex: "#d993ad", label: "Rose" },
  { token: "var(--cat-sky)", hex: "#74bde0", label: "Sky" },
  { token: "var(--cat-green)", hex: "#72c59a", label: "Green" },
  { token: "var(--cat-amber)", hex: "#d9b46a", label: "Amber" },
  { token: "var(--cat-violet)", hex: "#a99cf3", label: "Violet" },
  { token: "var(--cat-orange)", hex: "#dba06c", label: "Orange" },
  { token: "var(--cat-blue)", hex: "#7fa6f5", label: "Blue" },
  { token: "var(--cat-gray)", hex: "#9298a3", label: "Gray" },
] as const;

function toKebabCase(pascal: string): string {
  return pascal
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1-$2")
    .toLowerCase();
}

const ALL_LUCIDE_ICON_NAMES = Object.keys(icons).map(toKebabCase);

function slugifyLocal(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function isSameSwatch(current: string | null, swatch: (typeof CATEGORY_SWATCHES)[number]): boolean {
  if (!current) return swatch.token === "var(--cat-blue)";
  const norm = current.trim().toLowerCase();
  return norm === swatch.token.toLowerCase() || norm === swatch.hex.toLowerCase();
}

type CategoryInspectorProps = {
  category: TaxonomyCategory;
  allCategories: TaxonomyCategory[];
  scope: CategoryScope;
  onSaved: () => void;
  onRequestDelete: (category: TaxonomyCategory) => void;
};

export function CategoryInspector({
  category,
  allCategories,
  scope,
  onSaved,
  onRequestDelete,
}: CategoryInspectorProps) {
  const [name, setName] = useState(category.name);
  const [slug, setSlug] = useState(category.slug);
  const [slugTouched, setSlugTouched] = useState(false);
  const [parentId, setParentId] = useState<string | null>(category.parentId);
  const [icon, setIcon] = useState(category.icon || "folder");
  const [color, setColor] = useState(category.color || "var(--cat-blue)");
  const [description, setDescription] = useState(category.description ?? "");
  const [saving, setSaving] = useState(false);

  const [parentPopoverOpen, setParentPopoverOpen] = useState(false);
  const [allIconsOpen, setAllIconsOpen] = useState(false);
  const [iconSearch, setIconSearch] = useState("");

  const scoped = useMemo(
    () => allCategories.filter((c) => c.scope === scope),
    [allCategories, scope]
  );

  const byId = useMemo(
    () => new Map(scoped.map((c) => [c.id, c])),
    [scoped]
  );

  const childrenMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const c of scoped) {
      if (c.parentId) {
        const list = map.get(c.parentId) ?? [];
        list.push(c.id);
        map.set(c.parentId, list);
      }
    }
    return map;
  }, [scoped]);

  const hasChildren = (childrenMap.get(category.id)?.length ?? 0) > 0;

  // Compute valid parent candidates (exclude self, descendants, and depth > 3)
  const validParents = useMemo(() => {
    const excluded = new Set<string>();
    const stack = [category.id];
    while (stack.length > 0) {
      const cur = stack.pop()!;
      if (excluded.has(cur)) continue;
      excluded.add(cur);
      for (const ch of childrenMap.get(cur) ?? []) stack.push(ch);
    }

    function subtreeHeight(id: string): number {
      const kids = childrenMap.get(id) ?? [];
      if (kids.length === 0) return 0;
      return Math.max(...kids.map((k) => 1 + subtreeHeight(k)));
    }

    function depthOf(id: string): number {
      let d = 0;
      let cur: string | null = id;
      const seen = new Set<string>();
      while (cur) {
        if (seen.has(cur)) break;
        seen.add(cur);
        d += 1;
        cur = byId.get(cur)?.parentId ?? null;
      }
      return d;
    }

    const myHeight = subtreeHeight(category.id);

    return scoped
      .filter((c) => {
        if (excluded.has(c.id)) return false;
        return depthOf(c.id) + 1 + myHeight <= 3;
      })
      .map((c) => ({
        ...c,
        depth: depthOf(c.id),
      }));
  }, [category.id, childrenMap, scoped, byId]);

  const rootCategory = useMemo(() => {
    let cur: TaxonomyCategory | undefined = category;
    const seen = new Set<string>();
    while (cur?.parentId) {
      if (seen.has(cur.id)) break;
      seen.add(cur.id);
      const next = byId.get(cur.parentId);
      if (!next) break;
      cur = next;
    }
    return cur ?? category;
  }, [category, byId]);

  const filteredLucideIcons = useMemo(() => {
    const q = iconSearch.trim().toLowerCase();
    const list = q
      ? ALL_LUCIDE_ICON_NAMES.filter((n) => n.includes(q))
      : ALL_LUCIDE_ICON_NAMES;
    return list.slice(0, 60);
  }, [iconSearch]);

  const isTopLevel = parentId === null;
  const headerColor = isTopLevel
    ? color
    : rootCategory.color || "var(--cat-blue)";
  const headerIcon = isTopLevel ? icon : rootCategory.icon || "folder";
  const currentParent = parentId ? byId.get(parentId) : null;

  function handleNameChange(val: string) {
    setName(val);
    if (!slugTouched) {
      setSlug(slugifyLocal(val));
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await updateCategory({
      id: category.id,
      name,
      slug,
      parentId,
      icon: isTopLevel ? icon : null,
      color: isTopLevel ? color : null,
      description,
    });
    setSaving(false);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Saved "${name.trim()}"`);
    onSaved();
  }

  return (
    <section
      aria-label="Category details"
      className="flex-1 basis-[340px] max-w-[420px] bg-[var(--bg-dialog)] border border-[var(--border)] rounded-[14px] flex flex-col"
    >
      <div className="flex items-center gap-3 px-[18px] pt-[18px] pb-[14px] border-b border-white/[0.06]">
        <span
          style={{
            color: headerColor,
            backgroundColor: `color-mix(in srgb, ${headerColor} 15%, transparent)`,
            borderColor: `color-mix(in srgb, ${headerColor} 30%, transparent)`,
          }}
          className="w-9 h-9 flex-none rounded-[10px] border flex items-center justify-center"
        >
          <DynamicIcon name={headerIcon} size={18} strokeWidth={1.8} />
        </span>
        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
          <span className="text-[15px] font-semibold text-[var(--text-1)] truncate">
            {name || category.name}
          </span>
          <span className="text-[12.5px] text-[var(--text-3)] truncate tabular-nums">
            {category.subtreeCount} bookmarks · /{category.path}
          </span>
        </div>
      </div>

      <form onSubmit={handleSave} className="flex flex-col">
        <div className="p-[18px] py-4 flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12.5px] text-[var(--text-2)]">Name</span>
            <input
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              required
              className="h-[34px] px-2.5 bg-[var(--bg-panel)] border border-white/10 rounded-[8px] text-[13.5px] text-[var(--text-1)] outline-none focus:border-[var(--accent)]"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12.5px] text-[var(--text-2)]">Slug</span>
            <input
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              required
              className="h-[34px] px-2.5 bg-[var(--bg-panel)] border border-white/10 rounded-[8px] text-[13px] font-mono text-[var(--text-2)] outline-none focus:border-[var(--accent)]"
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <span className="text-[12.5px] text-[var(--text-2)]">Parent</span>
            <Popover open={parentPopoverOpen} onOpenChange={setParentPopoverOpen}>
              <PopoverTrigger
                render={
                  <button
                    type="button"
                    className="flex items-center justify-between gap-2 h-[34px] px-2.5 bg-[var(--bg-panel)] border border-white/10 rounded-[8px] text-[13.5px] text-[var(--text-1)] hover:bg-white/[0.04] transition-colors cursor-pointer"
                  >
                    <span className="truncate">
                      {currentParent ? currentParent.name : "None (top level)"}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-[var(--text-4)] flex-none" />
                  </button>
                }
              />
              <PopoverContent className="w-[300px] p-1" align="start">
                <div className="max-h-[240px] overflow-y-auto flex flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setParentId(null);
                      setParentPopoverOpen(false);
                    }}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-[6px] text-[13px] text-[var(--text-1)] hover:bg-white/[0.06] text-left"
                  >
                    <span>None (top level)</span>
                    {parentId === null && (
                      <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                    )}
                  </button>
                  {validParents.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setParentId(p.id);
                        setParentPopoverOpen(false);
                      }}
                      style={{ paddingLeft: `${10 + (p.depth - 1) * 14}px` }}
                      className="flex items-center justify-between pr-2.5 py-1.5 rounded-[6px] text-[13px] text-[var(--text-2)] hover:bg-white/[0.06] text-left"
                    >
                      <span className="truncate">{p.name}</span>
                      {parentId === p.id && (
                        <Check className="h-3.5 w-3.5 text-[var(--accent-text)] flex-none" />
                      )}
                    </button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          </div>

          {isTopLevel ? (
            <>
              <div className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-[12.5px] text-[var(--text-2)]">Icon</span>
                  <Popover open={allIconsOpen} onOpenChange={setAllIconsOpen}>
                    <PopoverTrigger
                      render={
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 text-[12px] text-[var(--text-4)] hover:text-[var(--text-2)] cursor-pointer"
                        >
                          <Search className="h-3 w-3" />
                          any lucide icon
                        </button>
                      }
                    />
                    <PopoverContent className="w-[260px] p-0" align="end">
                      <Command shouldFilter={false}>
                        <CommandInput
                          placeholder="Search lucide icons…"
                          value={iconSearch}
                          onValueChange={setIconSearch}
                        />
                        <CommandList className="max-h-[220px]">
                          <CommandEmpty>No icon found.</CommandEmpty>
                          <CommandGroup>
                            {filteredLucideIcons.map((iconName) => (
                              <CommandItem
                                key={iconName}
                                value={iconName}
                                onSelect={() => {
                                  setIcon(iconName);
                                  setAllIconsOpen(false);
                                }}
                                className="flex items-center gap-2"
                              >
                                <DynamicIcon name={iconName} size={14} />
                                <span className="truncate text-[12.5px]">
                                  {iconName}
                                </span>
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>

                <div
                  role="radiogroup"
                  aria-label="Icon"
                  className="grid grid-cols-6 gap-1.5"
                >
                  {COMMON_CATEGORY_ICONS.map((iconName) => {
                    const checked = icon === iconName;
                    return (
                      <button
                        key={iconName}
                        type="button"
                        role="radio"
                        aria-checked={checked}
                        aria-label={iconName}
                        onClick={() => setIcon(iconName)}
                        style={
                          checked
                            ? {
                                color: color,
                                backgroundColor: `color-mix(in srgb, ${color} 15%, transparent)`,
                                borderColor: `color-mix(in srgb, ${color} 45%, transparent)`,
                              }
                            : undefined
                        }
                        className={`h-9 rounded-[8px] border flex items-center justify-center transition-colors cursor-pointer ${
                          checked
                            ? ""
                            : "bg-[var(--bg-panel)] border-[var(--border)] text-[var(--text-2)] hover:bg-white/[0.05]"
                        }`}
                      >
                        <DynamicIcon name={iconName} size={16} strokeWidth={1.8} />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[12.5px] text-[var(--text-2)]">Colour</span>
                <div
                  role="radiogroup"
                  aria-label="Colour"
                  className="flex flex-wrap gap-2"
                >
                  {CATEGORY_SWATCHES.map((sw) => {
                    const checked = isSameSwatch(color, sw);
                    return (
                      <button
                        key={sw.label}
                        type="button"
                        role="radio"
                        aria-checked={checked}
                        aria-label={sw.label}
                        onClick={() => setColor(sw.token)}
                        style={{ backgroundColor: sw.token }}
                        className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                          checked
                            ? "ring-2 ring-[var(--text-1)] ring-offset-2 ring-offset-[var(--bg-dialog)] scale-105"
                            : "opacity-85 hover:opacity-100"
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <p className="text-[12.5px] leading-[1.5] text-[var(--text-3)] px-3 py-2.5 rounded-[8px] bg-white/[0.03]">
              Subcategories use their parent&apos;s icon and colour, so the sidebar stays calm.
            </p>
          )}

          <label className="flex flex-col gap-1.5">
            <span className="text-[12.5px] text-[var(--text-2)]">
              Description{" "}
              <span className="text-[var(--text-4)]">
                · shown on the category page
              </span>
            </span>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary for this category…"
              className="resize-y px-2.5 py-2 bg-[var(--bg-panel)] border border-white/10 rounded-[8px] text-[13px] leading-[1.5] text-[var(--text-2)] outline-none focus:border-[var(--accent)]"
            />
          </label>
        </div>

        <div className="flex items-center gap-2 px-[18px] py-3 border-t border-white/[0.06]">
          <button
            type="button"
            disabled={hasChildren}
            onClick={() => onRequestDelete(category)}
            className="h-8 px-2.5 rounded-[8px] text-[13px] text-[var(--danger)] hover:bg-white/[0.05] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Delete…
          </button>
          <span className="flex-1 text-[12px] text-[var(--text-4)] truncate">
            {hasChildren
              ? "Delete subcategories first"
              : `${category.directCount} direct bookmarks`}
          </span>
          <button
            type="submit"
            disabled={saving}
            className="h-8 px-3.5 rounded-[8px] bg-[var(--text-1)] text-[var(--bg-app)] text-[13px] font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </section>
  );
}
