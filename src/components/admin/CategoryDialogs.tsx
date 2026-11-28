"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { DynamicIcon } from "@/components/shell/DynamicIcon";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createCategory, deleteCategory } from "@/lib/actions/taxonomy";
import type { CategoryScope, TaxonomyCategory } from "@/lib/queries/taxonomy";
import {
  CATEGORY_SWATCHES,
  COMMON_CATEGORY_ICONS,
} from "./CategoryInspector";

function slugifyLocal(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

type NewCategoryDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scope: CategoryScope;
  initialParentId: string | null;
  categories: TaxonomyCategory[];
  onCreated: (newId: string) => void;
};

export function NewCategoryDialog({
  open,
  onOpenChange,
  scope,
  initialParentId,
  categories,
  onCreated,
}: NewCategoryDialogProps) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [parentId, setParentId] = useState<string | null>(initialParentId);
  const [icon, setIcon] = useState<string>("folder");
  const [color, setColor] = useState<string>("var(--cat-blue)");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const scoped = useMemo(
    () => categories.filter((c) => c.scope === scope),
    [categories, scope]
  );
  const byId = useMemo(() => new Map(scoped.map((c) => [c.id, c])), [scoped]);

  // Only depth 1 or 2 categories can be parents
  const validParents = useMemo(() => {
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
    return scoped
      .map((c) => ({ ...c, depth: depthOf(c.id) }))
      .filter((c) => c.depth < 3);
  }, [scoped, byId]);

  const isTopLevel = !parentId;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await createCategory({
      scope,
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
    toast.success(`Created "${name.trim()}"`);
    onOpenChange(false);
    if (res.data?.id) onCreated(res.data.id);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>
            {parentId ? "New subcategory" : "New category"}
          </DialogTitle>
          <DialogDescription>
            {scope === "library"
              ? "Add a category to the library sidebar."
              : "Add a group to the prompts page."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12.5px] text-[var(--text-2)]">Name</span>
            <input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!slugTouched) setSlug(slugifyLocal(e.target.value));
              }}
              placeholder="e.g. Inspiration"
              autoFocus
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
              placeholder="inspiration"
              required
              className="h-[34px] px-2.5 bg-[var(--bg-panel)] border border-white/10 rounded-[8px] text-[13px] font-mono text-[var(--text-2)] outline-none focus:border-[var(--accent)]"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12.5px] text-[var(--text-2)]">Parent</span>
            <select
              value={parentId ?? ""}
              onChange={(e) => setParentId(e.target.value || null)}
              className="h-[34px] px-2.5 bg-[var(--bg-panel)] border border-white/10 rounded-[8px] text-[13.5px] text-[var(--text-1)] outline-none focus:border-[var(--accent)]"
            >
              <option value="">None (top level)</option>
              {validParents.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.depth === 2 ? `↳ ${p.name}` : p.name}
                </option>
              ))}
            </select>
          </label>

          {isTopLevel && (
            <>
              <div className="flex flex-col gap-1.5">
                <span className="text-[12.5px] text-[var(--text-2)]">Icon</span>
                <div className="grid grid-cols-6 gap-1.5">
                  {COMMON_CATEGORY_ICONS.map((iconName) => {
                    const checked = icon === iconName;
                    return (
                      <button
                        key={iconName}
                        type="button"
                        onClick={() => setIcon(iconName)}
                        style={
                          checked
                            ? {
                                color,
                                backgroundColor: `color-mix(in srgb, ${color} 15%, transparent)`,
                                borderColor: `color-mix(in srgb, ${color} 45%, transparent)`,
                              }
                            : undefined
                        }
                        className={`h-8 rounded-[7px] border flex items-center justify-center cursor-pointer ${
                          checked
                            ? ""
                            : "bg-[var(--bg-panel)] border-[var(--border)] text-[var(--text-2)] hover:bg-white/[0.05]"
                        }`}
                      >
                        <DynamicIcon name={iconName} size={15} />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-[12.5px] text-[var(--text-2)]">Colour</span>
                <div className="flex gap-2 flex-wrap">
                  {CATEGORY_SWATCHES.map((sw) => {
                    const checked = color === sw.token;
                    return (
                      <button
                        key={sw.label}
                        type="button"
                        aria-label={sw.label}
                        onClick={() => setColor(sw.token)}
                        style={{ backgroundColor: sw.token }}
                        className={`w-6 h-6 rounded-full cursor-pointer ${
                          checked
                            ? "ring-2 ring-[var(--text-1)] ring-offset-2 ring-offset-[var(--bg-dialog)]"
                            : "opacity-85 hover:opacity-100"
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            </>
          )}

          <label className="flex flex-col gap-1.5">
            <span className="text-[12.5px] text-[var(--text-2)]">
              Description
            </span>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description…"
              className="px-2.5 py-2 bg-[var(--bg-panel)] border border-white/10 rounded-[8px] text-[13px] text-[var(--text-2)] outline-none focus:border-[var(--accent)]"
            />
          </label>

          <DialogFooter className="mt-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-8 px-3 rounded-[8px] text-[13px] text-[var(--text-2)] hover:bg-white/[0.05] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-8 px-3.5 rounded-[8px] bg-[var(--text-1)] text-[var(--bg-app)] text-[13px] font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Creating…" : "Create"}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type DeleteCategoryDialogProps = {
  category: TaxonomyCategory | null;
  categories: TaxonomyCategory[];
  onClose: () => void;
  onDeleted: () => void;
};

export function DeleteCategoryDialog({
  category,
  categories,
  onClose,
  onDeleted,
}: DeleteCategoryDialogProps) {
  const [moveToId, setMoveToId] = useState<string>("");
  const [deleting, setDeleting] = useState(false);

  const hasChildren = useMemo(() => {
    if (!category) return false;
    return categories.some((c) => c.parentId === category.id);
  }, [category, categories]);

  const otherCategories = useMemo(() => {
    if (!category) return [];
    return categories.filter(
      (c) => c.scope === category.scope && c.id !== category.id
    );
  }, [category, categories]);

  async function handleConfirm() {
    if (!category) return;
    setDeleting(true);
    const res = await deleteCategory({
      id: category.id,
      moveBookmarksToId: moveToId || null,
    });
    setDeleting(false);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Deleted "${category.name}"`);
    onClose();
    onDeleted();
  }

  return (
    <Dialog open={Boolean(category)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>Delete &ldquo;{category?.name}&rdquo;?</DialogTitle>
          <DialogDescription>
            {hasChildren
              ? "This category has subcategories. Delete or move them first before deleting this category."
              : category && category.directCount > 0
                ? `${category.directCount} bookmark${category.directCount === 1 ? "" : "s"} currently use this category. Choose where they should go:`
                : "No bookmarks are directly assigned to this category."}
          </DialogDescription>
        </DialogHeader>

        {!hasChildren && category && category.directCount > 0 && (
          <label className="flex flex-col gap-1.5">
            <span className="text-[12.5px] text-[var(--text-2)]">
              Move bookmarks to
            </span>
            <select
              value={moveToId}
              onChange={(e) => setMoveToId(e.target.value)}
              className="h-[34px] px-2.5 bg-[var(--bg-panel)] border border-white/10 rounded-[8px] text-[13.5px] text-[var(--text-1)] outline-none focus:border-[var(--accent)]"
            >
              <option value="">Uncategorized</option>
              {otherCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} (/{c.path})
                </option>
              ))}
            </select>
          </label>
        )}

        <DialogFooter>
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3 rounded-[8px] text-[13px] text-[var(--text-2)] hover:bg-white/[0.05] cursor-pointer"
          >
            Cancel
          </button>
          {!hasChildren && (
            <button
              type="button"
              disabled={deleting}
              onClick={handleConfirm}
              className="h-8 px-3.5 rounded-[8px] bg-[var(--danger)] text-[var(--bg-app)] text-[13px] font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {deleting ? "Deleting…" : "Delete"}
            </button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
