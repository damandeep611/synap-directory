"use client";

import { useMemo, useState } from "react";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, MoreHorizontal, Plus } from "lucide-react";
import { DynamicIcon } from "@/components/shell/DynamicIcon";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { CategoryScope, TaxonomyCategory } from "@/lib/queries/taxonomy";
import { reorderCategories } from "@/lib/actions/taxonomy";
import { toast } from "sonner";

export type CategoryTreeNode = TaxonomyCategory & {
  depth: 1 | 2 | 3;
  children: CategoryTreeNode[];
};

type CategoryTreeProps = {
  scope: CategoryScope;
  categories: TaxonomyCategory[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onNewCategory: (parentId: string | null) => void;
  onRequestDelete: (category: TaxonomyCategory) => void;
  onReordered: () => void;
};

export function buildCategoryTree(
  categories: TaxonomyCategory[],
  scope: CategoryScope
): CategoryTreeNode[] {
  const scoped = categories
    .filter((c) => c.scope === scope)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));

  const byParent = new Map<string | null, TaxonomyCategory[]>();
  for (const c of scoped) {
    const key = c.parentId ?? null;
    const list = byParent.get(key) ?? [];
    list.push(c);
    byParent.set(key, list);
  }

  function buildLevel(
    parentId: string | null,
    depth: 1 | 2 | 3
  ): CategoryTreeNode[] {
    const items = byParent.get(parentId) ?? [];
    return items.map((c) => ({
      ...c,
      depth,
      children:
        depth < 3 ? buildLevel(c.id, (depth + 1) as 2 | 3) : [],
    }));
  }

  return buildLevel(null, 1);
}

type SortableRowProps = {
  node: CategoryTreeNode;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onNewCategory: (parentId: string | null) => void;
  onRequestDelete: (category: TaxonomyCategory) => void;
  onReordered: () => void;
  scope: CategoryScope;
};

function SortableCategoryRow({
  node,
  selectedId,
  onSelect,
  onNewCategory,
  onRequestDelete,
  onReordered,
  scope,
}: SortableRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: node.id });

  const isSelected = node.id === selectedId;
  const isTop = node.depth === 1;
  const indentPx = (node.depth - 1) * 24;
  const guides = Array.from({ length: node.depth - 1 }, (_, i) => 16 + i * 24);

  const colorToken = node.color || "var(--cat-blue)";

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.55 : 1,
      }}
      className="flex flex-col"
    >
      <div
        style={{ paddingLeft: `${8 + indentPx}px` }}
        className={`group relative flex items-center gap-2 h-10 pr-2 rounded-[9px] transition-colors ${
          isSelected
            ? "bg-[var(--bg-hover)] text-[var(--text-1)]"
            : "hover:bg-white/[0.04] text-[var(--text-2)]"
        }`}
      >
        {guides.map((leftPx, idx) => (
          <span
            key={idx}
            aria-hidden="true"
            style={{ left: `${leftPx}px` }}
            className="pointer-events-none absolute top-0 bottom-0 w-px bg-white/[0.07]"
          />
        ))}

        <button
          type="button"
          aria-label={`Reorder ${node.name}`}
          {...attributes}
          {...listeners}
          className="flex-none p-0.5 text-[var(--text-4)]/60 group-hover:text-[var(--text-3)] cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => onSelect(node.id)}
          aria-current={isSelected ? "true" : undefined}
          className="flex-1 min-w-0 flex items-center gap-2.5 h-full text-left cursor-pointer"
        >
          {isTop && (
            <span
              style={{
                color: colorToken,
                backgroundColor: `color-mix(in srgb, ${colorToken} 15%, transparent)`,
                borderColor: `color-mix(in srgb, ${colorToken} 30%, transparent)`,
              }}
              className="w-[26px] h-[26px] flex-none rounded-[7px] border flex items-center justify-center"
            >
              <DynamicIcon name={node.icon} size={14} strokeWidth={1.9} />
            </span>
          )}
          <span
            className={`truncate text-[13.5px] ${
              isTop
                ? "font-medium text-[var(--text-1)]"
                : "font-normal text-[var(--text-2)]"
            }`}
          >
            {node.name}
          </span>
          <span className="text-[12.5px] text-[var(--text-4)] tabular-nums">
            {node.subtreeCount}
          </span>
        </button>

        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
          {node.depth < 3 && (
            <button
              type="button"
              onClick={() => onNewCategory(node.id)}
              aria-label={`Add subcategory under ${node.name}`}
              title="Add subcategory"
              className="w-[26px] h-[26px] flex items-center justify-center rounded-[6px] text-[var(--text-2)] hover:bg-white/[0.07]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  aria-label={`More actions for ${node.name}`}
                  className="w-[26px] h-[26px] flex items-center justify-center rounded-[6px] text-[var(--text-2)] hover:bg-white/[0.07]"
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </button>
              }
            />
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onSelect(node.id)}>
                Rename / Edit
              </DropdownMenuItem>
              {node.depth < 3 && (
                <DropdownMenuItem onClick={() => onNewCategory(node.id)}>
                  Add subcategory
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                className="text-[var(--danger)] focus:text-[var(--danger)]"
                onClick={() => onRequestDelete(node)}
              >
                Delete…
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {node.children.length > 0 && (
        <SortableSiblingList
          scope={scope}
          parentId={node.id}
          nodes={node.children}
          selectedId={selectedId}
          onSelect={onSelect}
          onNewCategory={onNewCategory}
          onRequestDelete={onRequestDelete}
          onReordered={onReordered}
        />
      )}
    </div>
  );
}

function SortableSiblingList({
  scope,
  parentId,
  nodes,
  selectedId,
  onSelect,
  onNewCategory,
  onRequestDelete,
  onReordered,
}: {
  scope: CategoryScope;
  parentId: string | null;
  nodes: CategoryTreeNode[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onNewCategory: (parentId: string | null) => void;
  onRequestDelete: (category: TaxonomyCategory) => void;
  onReordered: () => void;
}) {
  const [orderOverride, setOrderOverride] = useState<string[] | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const orderedNodes = useMemo(() => {
    if (!orderOverride) return nodes;
    const map = new Map(nodes.map((n) => [n.id, n]));
    const next = orderOverride
      .map((id) => map.get(id))
      .filter((n): n is CategoryTreeNode => Boolean(n));
    return next.length === nodes.length ? next : nodes;
  }, [nodes, orderOverride]);

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const ids = orderedNodes.map((n) => n.id);
    const oldIndex = ids.indexOf(String(active.id));
    const newIndex = ids.indexOf(String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;

    const nextIds = arrayMove(ids, oldIndex, newIndex);
    setOrderOverride(nextIds);

    const res = await reorderCategories({
      scope,
      parentId,
      orderedIds: nextIds,
    });
    if (!res.ok) {
      setOrderOverride(null);
      toast.error(res.error);
      return;
    }
    setOrderOverride(null);
    onReordered();
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={orderedNodes.map((n) => n.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex flex-col">
          {orderedNodes.map((node) => (
            <SortableCategoryRow
              key={node.id}
              scope={scope}
              node={node}
              selectedId={selectedId}
              onSelect={onSelect}
              onNewCategory={onNewCategory}
              onRequestDelete={onRequestDelete}
              onReordered={onReordered}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

export function CategoryTree({
  scope,
  categories,
  selectedId,
  onSelect,
  onNewCategory,
  onRequestDelete,
  onReordered,
}: CategoryTreeProps) {
  const tree = useMemo(
    () => buildCategoryTree(categories, scope),
    [categories, scope]
  );

  return (
    <section
      aria-label="Category tree"
      className="flex-1 min-w-0 basis-[420px] bg-[var(--bg-dialog)] border border-[var(--border)] rounded-[14px] p-2"
    >
      <div className="flex items-center gap-2 px-2 pt-1.5 pb-2.5">
        <span className="flex-1 text-[12.5px] text-[var(--text-4)]">
          Drag to reorder · parent changes in inspector (max 3 levels)
        </span>
        <button
          type="button"
          onClick={() => onNewCategory(null)}
          className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[7px] border border-[var(--border-strong)] bg-transparent text-[var(--text-1)] text-[12.5px] hover:bg-white/[0.05] transition-colors cursor-pointer"
        >
          <Plus className="h-3 w-3" />
          New category
        </button>
      </div>

      {tree.length === 0 ? (
        <div className="py-12 text-center text-[13px] text-[var(--text-3)]">
          No categories in this scope yet.
        </div>
      ) : (
        <SortableSiblingList
          scope={scope}
          parentId={null}
          nodes={tree}
          selectedId={selectedId}
          onSelect={onSelect}
          onNewCategory={onNewCategory}
          onRequestDelete={onRequestDelete}
          onReordered={onReordered}
        />
      )}
    </section>
  );
}
