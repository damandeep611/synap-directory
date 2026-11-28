"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type {
  CategoryScope,
  TaxonomyCategory,
  TaxonomyData,
} from "@/lib/queries/taxonomy";
import { CategoryTree } from "./CategoryTree";
import { CategoryInspector } from "./CategoryInspector";
import { DeleteCategoryDialog, NewCategoryDialog } from "./CategoryDialogs";
import { KindsTab } from "./KindsTab";
import { TagsTab } from "./TagsTab";

type TabId = "categories" | "kinds" | "tags";

type TaxonomyViewProps = {
  data: TaxonomyData;
  initialTab: TabId;
  initialScope: CategoryScope;
  initialCategoryId: string | null;
};

export function TaxonomyView({
  data,
  initialTab,
  initialScope,
  initialCategoryId,
}: TaxonomyViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const tabParam = searchParams.get("tab");
  const activeTab: TabId =
    tabParam === "kinds" || tabParam === "tags" || tabParam === "categories"
      ? tabParam
      : initialTab;

  const scopeParam = searchParams.get("scope");
  const activeScope: CategoryScope =
    scopeParam === "prompts" || scopeParam === "library"
      ? scopeParam
      : initialScope;

  const catParam = searchParams.get("category") ?? initialCategoryId;

  const scopedCategories = useMemo(
    () => data.categories.filter((c) => c.scope === activeScope),
    [data.categories, activeScope]
  );

  const selectedCategory = useMemo(() => {
    if (catParam) {
      const found = scopedCategories.find((c) => c.id === catParam);
      if (found) return found;
    }
    return scopedCategories[0] ?? null;
  }, [scopedCategories, catParam]);

  const [newDialogState, setNewDialogState] = useState<{
    open: boolean;
    parentId: string | null;
    key: number;
  }>({ open: false, parentId: null, key: 0 });

  const [deleteTarget, setDeleteTarget] = useState<TaxonomyCategory | null>(null);

  function updateQuery(updates: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v === null) next.delete(k);
      else next.set(k, v);
    }
    const qs = next.toString();
    router.replace(qs ? `/taxonomy?${qs}` : "/taxonomy", { scroll: false });
  }

  function handleTabChange(nextTab: TabId) {
    updateQuery({
      tab: nextTab === "categories" ? null : nextTab,
    });
  }

  function handleScopeChange(nextScope: CategoryScope) {
    updateQuery({
      scope: nextScope === "library" ? null : nextScope,
      category: null,
    });
  }

  function handleSelectCategory(id: string) {
    updateQuery({ category: id });
  }

  function handleOpenNewCategory(parentId: string | null) {
    setNewDialogState((prev) => ({
      open: true,
      parentId,
      key: prev.key + 1,
    }));
  }

  function handleMutated() {
    router.refresh();
  }

  const tabs: { id: TabId; label: string; count: number }[] = [
    { id: "categories", label: "Categories", count: data.categories.length },
    { id: "kinds", label: "Kinds", count: data.kinds.length },
    { id: "tags", label: "Tags", count: data.tags.length },
  ];

  return (
    <div className="flex flex-col min-w-0">
      <div className="px-6 md:px-8 pt-7 md:pt-8 flex flex-col gap-1.5">
        <h1 className="text-[24px] font-semibold tracking-[-0.022em] text-[var(--text-1)]">
          Taxonomy
        </h1>
        <p className="text-[13.5px] text-[var(--text-2)]">
          How the library is organised. Categories are for browsing, kinds say
          what a thing is, tags work across everything.
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Sections"
        className="flex gap-5 mx-6 md:mx-8 mt-5 border-b border-[var(--border)]"
      >
        {tabs.map((t) => {
          const selected = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => handleTabChange(t.id)}
              className={`relative flex items-center gap-1.5 pb-2.5 text-[13.5px] transition-colors cursor-pointer ${
                selected
                  ? "font-medium text-[var(--text-1)] after:absolute after:inset-x-0 after:-bottom-px after:h-[2px] after:bg-[var(--text-1)]"
                  : "text-[var(--text-3)] hover:text-[var(--text-1)]"
              }`}
            >
              <span>{t.label}</span>
              <span className="text-[12px] text-[var(--text-4)] tabular-nums">
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="px-6 md:px-8 py-5 pb-12">
        {activeTab === "categories" && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <div
                role="radiogroup"
                aria-label="Category scope"
                className="inline-flex p-0.5 rounded-[9px] bg-[var(--bg-raised)] border border-[var(--border)]"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={activeScope === "library"}
                  onClick={() => handleScopeChange("library")}
                  className={`h-7 px-3 rounded-[7px] text-[12.5px] transition-colors cursor-pointer ${
                    activeScope === "library"
                      ? "bg-[var(--bg-chip)] text-[var(--text-1)] font-medium"
                      : "text-[var(--text-3)] hover:text-[var(--text-1)]"
                  }`}
                >
                  Library
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={activeScope === "prompts"}
                  onClick={() => handleScopeChange("prompts")}
                  className={`h-7 px-3 rounded-[7px] text-[12.5px] transition-colors cursor-pointer ${
                    activeScope === "prompts"
                      ? "bg-[var(--bg-chip)] text-[var(--text-1)] font-medium"
                      : "text-[var(--text-3)] hover:text-[var(--text-1)]"
                  }`}
                >
                  Prompt groups
                </button>
              </div>
            </div>

            <div className="flex gap-5 flex-wrap items-start">
              <CategoryTree
                scope={activeScope}
                categories={data.categories}
                selectedId={selectedCategory?.id ?? null}
                onSelect={handleSelectCategory}
                onNewCategory={handleOpenNewCategory}
                onRequestDelete={setDeleteTarget}
                onReordered={handleMutated}
              />

              {selectedCategory ? (
                <CategoryInspector
                  key={`${selectedCategory.id}:${selectedCategory.path}:${selectedCategory.name}`}
                  category={selectedCategory}
                  allCategories={data.categories}
                  scope={activeScope}
                  onSaved={handleMutated}
                  onRequestDelete={setDeleteTarget}
                />
              ) : (
                <section
                  aria-label="Category details"
                  className="flex-1 basis-[340px] max-w-[420px] bg-[var(--bg-dialog)] border border-[var(--border)] rounded-[14px] p-6 text-[13px] text-[var(--text-3)]"
                >
                  Select a category to inspect or create a new one.
                </section>
              )}
            </div>
          </div>
        )}

        {activeTab === "kinds" && (
          <KindsTab kinds={data.kinds} onChanged={handleMutated} />
        )}

        {activeTab === "tags" && (
          <TagsTab
            tags={data.tags}
            suggestions={data.tagSuggestions}
            onChanged={handleMutated}
          />
        )}
      </div>

      {newDialogState.open && (
        <NewCategoryDialog
          key={newDialogState.key}
          open={newDialogState.open}
          onOpenChange={(open) =>
            setNewDialogState((prev) => ({ ...prev, open }))
          }
          scope={activeScope}
          initialParentId={newDialogState.parentId}
          categories={data.categories}
          onCreated={(newId) => {
            updateQuery({ category: newId });
            handleMutated();
          }}
        />
      )}

      <DeleteCategoryDialog
        key={deleteTarget?.id ?? "none"}
        category={deleteTarget}
        categories={data.categories}
        onClose={() => setDeleteTarget(null)}
        onDeleted={() => {
          if (deleteTarget && selectedCategory?.id === deleteTarget.id) {
            updateQuery({ category: null });
          }
          handleMutated();
        }}
      />
    </div>
  );
}
