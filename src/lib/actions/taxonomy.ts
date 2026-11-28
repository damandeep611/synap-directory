"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { and, count, eq, inArray, isNull, notInArray, sql } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { bookmarks, bookmarkTags, categories, kinds, tags } from "@/db/schema/content";
import { reembedBookmarks } from "@/lib/ai/embedding-text";
import { normaliseTag } from "@/lib/tags";
import { requireAdmin } from "@/lib/viewer";
import type { CategoryScope } from "@/lib/queries/taxonomy";

export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function revalidateTaxonomyPaths() {
  revalidatePath("/", "layout");
  revalidatePath("/taxonomy");
  revalidatePath("/library");
  revalidatePath("/prompts");
  revalidatePath("/manage");
}

function getDepthAndAncestors(
  catId: string | null,
  byId: Map<string, { id: string; parentId: string | null; scope: CategoryScope; path: string }>
): { depth: number; ancestorIds: Set<string> } {
  let depth = 0;
  const ancestorIds = new Set<string>();
  let curId = catId;
  while (curId) {
    if (ancestorIds.has(curId)) break;
    ancestorIds.add(curId);
    depth += 1;
    curId = byId.get(curId)?.parentId ?? null;
  }
  return { depth, ancestorIds };
}

function getSubtreeHeight(
  rootId: string,
  childrenMap: Map<string, string[]>
): number {
  const children = childrenMap.get(rootId) ?? [];
  if (children.length === 0) return 0;
  let maxChild = 0;
  for (const childId of children) {
    maxChild = Math.max(maxChild, 1 + getSubtreeHeight(childId, childrenMap));
  }
  return maxChild;
}

export async function createCategory(input: {
  scope: CategoryScope;
  name: string;
  slug?: string;
  parentId?: string | null;
  icon?: string | null;
  color?: string | null;
  description?: string | null;
}): Promise<ActionResult<{ id: string }>> {
  await requireAdmin();

  const name = input.name.trim();
  if (!name) return { ok: false, error: "Category name is required." };

  const slug = slugify(input.slug?.trim() || name);
  if (!slug) return { ok: false, error: "Slug must contain letters or numbers." };

  const allCats = await db
    .select()
    .from(categories)
    .where(eq(categories.scope, input.scope));
  const byId = new Map(allCats.map((c) => [c.id, c]));

  const parentId = input.parentId || null;
  let parentPath = "";
  if (parentId) {
    const parent = byId.get(parentId);
    if (!parent) {
      return { ok: false, error: "Selected parent category was not found." };
    }
    const { depth } = getDepthAndAncestors(parentId, byId);
    if (depth >= 3) {
      return { ok: false, error: "Categories can only be nested up to 3 levels deep." };
    }
    parentPath = parent.path;
  }

  const path = parentPath ? `${parentPath}/${slug}` : slug;
  if (allCats.some((c) => c.path === path)) {
    return { ok: false, error: `A category with path "/${path}" already exists.` };
  }

  const siblings = allCats.filter((c) => c.parentId === parentId);
  const maxOrder = siblings.reduce((m, c) => Math.max(m, c.sortOrder), -1);

  const [inserted] = await db
    .insert(categories)
    .values({
      scope: input.scope,
      parentId,
      name,
      slug,
      path,
      description: input.description?.trim() || null,
      icon: parentId ? null : input.icon?.trim() || "folder",
      color: parentId ? null : input.color?.trim() || "var(--cat-blue)",
      sortOrder: maxOrder + 1,
    })
    .returning({ id: categories.id });

  revalidateTaxonomyPaths();
  return { ok: true, data: { id: inserted.id } };
}

export async function updateCategory(input: {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  icon?: string | null;
  color?: string | null;
  description?: string | null;
}): Promise<ActionResult> {
  await requireAdmin();

  const name = input.name.trim();
  if (!name) return { ok: false, error: "Category name is required." };

  const slug = slugify(input.slug.trim() || name);
  if (!slug) return { ok: false, error: "Slug must contain letters or numbers." };

  const [existing] = await db
    .select()
    .from(categories)
    .where(eq(categories.id, input.id))
    .limit(1);
  if (!existing) return { ok: false, error: "Category not found." };

  const allCats = await db
    .select()
    .from(categories)
    .where(eq(categories.scope, existing.scope));
  const byId = new Map(allCats.map((c) => [c.id, c]));
  const childrenMap = new Map<string, string[]>();
  for (const c of allCats) {
    if (c.parentId) {
      const list = childrenMap.get(c.parentId) ?? [];
      list.push(c.id);
      childrenMap.set(c.parentId, list);
    }
  }

  // Collect self + all descendants to prevent cycles
  const subtreeIds = new Set<string>();
  const stack = [existing.id];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    if (subtreeIds.has(cur)) continue;
    subtreeIds.add(cur);
    for (const childId of childrenMap.get(cur) ?? []) {
      stack.push(childId);
    }
  }

  const parentId = input.parentId || null;
  let parentPath = "";
  let parentDepth = 0;
  if (parentId) {
    if (subtreeIds.has(parentId)) {
      return {
        ok: false,
        error: "A category cannot be placed inside itself or its subcategories.",
      };
    }
    const parent = byId.get(parentId);
    if (!parent) {
      return { ok: false, error: "Selected parent category was not found." };
    }
    parentPath = parent.path;
    parentDepth = getDepthAndAncestors(parentId, byId).depth;
  }

  const subtreeHeight = getSubtreeHeight(existing.id, childrenMap);
  if (parentDepth + 1 + subtreeHeight > 3) {
    return {
      ok: false,
      error: "Moving this category here would exceed the maximum depth of 3 levels.",
    };
  }

  // Recompute paths for existing + all descendants
  const newRootPath = parentPath ? `${parentPath}/${slug}` : slug;
  const pathUpdates = new Map<string, string>();
  pathUpdates.set(existing.id, newRootPath);

  function assignDescendantPaths(nodeId: string, nodePath: string) {
    for (const childId of childrenMap.get(nodeId) ?? []) {
      const child = byId.get(childId)!;
      const childPath = `${nodePath}/${child.slug}`;
      pathUpdates.set(childId, childPath);
      assignDescendantPaths(childId, childPath);
    }
  }
  assignDescendantPaths(existing.id, newRootPath);

  // Check for path conflicts outside the moved subtree
  const newPaths = new Set(pathUpdates.values());
  const conflict = allCats.find(
    (c) => !subtreeIds.has(c.id) && newPaths.has(c.path)
  );
  if (conflict) {
    return {
      ok: false,
      error: `Another category already uses the path "/${conflict.path}".`,
    };
  }

  await db.transaction(async (tx) => {
    // Update root category
    await tx
      .update(categories)
      .set({
        name,
        slug,
        parentId,
        path: newRootPath,
        description: input.description?.trim() || null,
        icon: parentId ? null : input.icon?.trim() || existing.icon || "folder",
        color: parentId ? null : input.color?.trim() || existing.color || "var(--cat-blue)",
      })
      .where(eq(categories.id, existing.id));

    // Update descendant paths
    for (const [descId, descPath] of pathUpdates.entries()) {
      if (descId === existing.id) continue;
      await tx
        .update(categories)
        .set({ path: descPath })
        .where(eq(categories.id, descId));
    }
  });

  revalidateTaxonomyPaths();
  return { ok: true };
}

export async function reorderCategories(input: {
  scope: CategoryScope;
  parentId: string | null;
  orderedIds: string[];
}): Promise<ActionResult> {
  await requireAdmin();
  if (input.orderedIds.length === 0) return { ok: true };

  await db.transaction(async (tx) => {
    for (let i = 0; i < input.orderedIds.length; i += 1) {
      await tx
        .update(categories)
        .set({ sortOrder: i })
        .where(
          and(
            eq(categories.id, input.orderedIds[i]),
            eq(categories.scope, input.scope),
            input.parentId
              ? eq(categories.parentId, input.parentId)
              : isNull(categories.parentId)
          )
        );
    }
  });

  revalidateTaxonomyPaths();
  return { ok: true };
}

export async function deleteCategory(input: {
  id: string;
  moveBookmarksToId: string | null;
}): Promise<ActionResult> {
  await requireAdmin();

  const [existing] = await db
    .select()
    .from(categories)
    .where(eq(categories.id, input.id))
    .limit(1);
  if (!existing) return { ok: false, error: "Category not found." };

  const [childCountRow] = await db
    .select({ total: count() })
    .from(categories)
    .where(eq(categories.parentId, input.id));
  if (Number(childCountRow?.total ?? 0) > 0) {
    return {
      ok: false,
      error: "Delete or move subcategories before deleting this category.",
    };
  }

  if (input.moveBookmarksToId === input.id) {
    return { ok: false, error: "Cannot move bookmarks to the category being deleted." };
  }

  if (input.moveBookmarksToId) {
    const [target] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.id, input.moveBookmarksToId))
      .limit(1);
    if (!target) {
      return { ok: false, error: "Target category was not found." };
    }
  }

  await db.transaction(async (tx) => {
    await tx
      .update(bookmarks)
      .set({ categoryId: input.moveBookmarksToId })
      .where(eq(bookmarks.categoryId, input.id));
    await tx.delete(categories).where(eq(categories.id, input.id));
  });

  revalidateTaxonomyPaths();
  return { ok: true };
}

export async function createKind(input: {
  name: string;
  slug?: string;
  icon?: string;
  hasContent?: boolean;
  urlPattern?: string | null;
}): Promise<ActionResult<{ id: string }>> {
  await requireAdmin();

  const name = input.name.trim();
  if (!name) return { ok: false, error: "Kind name is required." };

  const slug = slugify(input.slug?.trim() || name);
  if (!slug) return { ok: false, error: "Slug must contain letters or numbers." };

  const [dup] = await db
    .select({ id: kinds.id })
    .from(kinds)
    .where(eq(kinds.slug, slug))
    .limit(1);
  if (dup) return { ok: false, error: `A kind with slug "${slug}" already exists.` };

  const existingKinds = await db.select({ sortOrder: kinds.sortOrder }).from(kinds);
  const maxOrder = existingKinds.reduce((m, k) => Math.max(m, k.sortOrder), -1);

  const [inserted] = await db
    .insert(kinds)
    .values({
      name,
      slug,
      icon: input.icon?.trim() || "bookmark",
      hasContent: Boolean(input.hasContent),
      urlPattern: input.urlPattern?.trim() || null,
      sortOrder: maxOrder + 1,
    })
    .returning({ id: kinds.id });

  revalidateTaxonomyPaths();
  return { ok: true, data: { id: inserted.id } };
}

export async function updateKind(input: {
  id: string;
  name?: string;
  slug?: string;
  icon?: string;
  hasContent?: boolean;
  urlPattern?: string | null;
}): Promise<ActionResult> {
  await requireAdmin();

  const [existing] = await db
    .select()
    .from(kinds)
    .where(eq(kinds.id, input.id))
    .limit(1);
  if (!existing) return { ok: false, error: "Kind not found." };

  const updates: Partial<typeof kinds.$inferInsert> = {};
  if (input.name !== undefined) {
    const trimmed = input.name.trim();
    if (!trimmed) return { ok: false, error: "Kind name is required." };
    updates.name = trimmed;
  }
  if (input.slug !== undefined) {
    const nextSlug = slugify(input.slug);
    if (!nextSlug) return { ok: false, error: "Slug must contain letters or numbers." };
    if (nextSlug !== existing.slug) {
      const [dup] = await db
        .select({ id: kinds.id })
        .from(kinds)
        .where(eq(kinds.slug, nextSlug))
        .limit(1);
      if (dup) {
        return { ok: false, error: `A kind with slug "${nextSlug}" already exists.` };
      }
    }
    updates.slug = nextSlug;
  }
  if (input.icon !== undefined) {
    updates.icon = input.icon.trim() || "bookmark";
  }
  if (input.hasContent !== undefined) {
    updates.hasContent = input.hasContent;
  }
  if (input.urlPattern !== undefined) {
    updates.urlPattern = input.urlPattern?.trim() || null;
  }

  await db.update(kinds).set(updates).where(eq(kinds.id, input.id));
  revalidateTaxonomyPaths();
  return { ok: true };
}

export async function deleteKind(input: { id: string }): Promise<ActionResult> {
  await requireAdmin();

  const [usage] = await db
    .select({ total: count() })
    .from(bookmarks)
    .where(eq(bookmarks.kindId, input.id));
  if (Number(usage?.total ?? 0) > 0) {
    return {
      ok: false,
      error: "Cannot delete a kind while bookmarks are still using it.",
    };
  }

  await db.delete(kinds).where(eq(kinds.id, input.id));
  revalidateTaxonomyPaths();
  return { ok: true };
}

export async function renameTag(input: {
  id: string;
  name: string;
}): Promise<
  | { ok: true }
  | { ok: false; error: string; conflictWith?: { id: string; name: string; slug: string } }
> {
  await requireAdmin();

  const normalised = normaliseTag(input.name);
  if (!normalised) {
    return { ok: false, error: "Tag name must contain letters or numbers." };
  }

  const [dup] = await db
    .select({ id: tags.id, name: tags.name, slug: tags.slug })
    .from(tags)
    .where(eq(tags.slug, normalised))
    .limit(1);

  if (dup && dup.id !== input.id) {
    return {
      ok: false,
      error: `Tag "${dup.name}" already exists.`,
      conflictWith: dup,
    };
  }

  await db
    .update(tags)
    .set({ name: normalised, slug: normalised })
    .where(eq(tags.id, input.id));

  const affected = await db
    .select({ bookmarkId: bookmarkTags.bookmarkId })
    .from(bookmarkTags)
    .where(eq(bookmarkTags.tagId, input.id));
  const affectedIds = affected.map((r) => r.bookmarkId);
  if (affectedIds.length > 0) {
    after(() => reembedBookmarks(affectedIds));
  }

  revalidateTaxonomyPaths();
  return { ok: true };
}

export async function mergeTags(input: {
  sourceId: string;
  targetId: string;
}): Promise<ActionResult> {
  await requireAdmin();

  if (input.sourceId === input.targetId) {
    return { ok: false, error: "Source and target tags must be different." };
  }

  const rows = await db
    .select({ id: tags.id })
    .from(tags)
    .where(inArray(tags.id, [input.sourceId, input.targetId]));
  if (rows.length < 2) {
    return { ok: false, error: "One or both tags were not found." };
  }

  const affected = await db
    .select({ bookmarkId: bookmarkTags.bookmarkId })
    .from(bookmarkTags)
    .where(eq(bookmarkTags.tagId, input.sourceId));
  const affectedIds = affected.map((r) => r.bookmarkId);

  await db.transaction(async (tx) => {
    await tx.execute(sql`
      INSERT INTO bookmark_tags (bookmark_id, tag_id)
      SELECT bookmark_id, ${input.targetId}
      FROM bookmark_tags
      WHERE tag_id = ${input.sourceId}
      ON CONFLICT DO NOTHING
    `);
    await tx.delete(tags).where(eq(tags.id, input.sourceId));
  });

  if (affectedIds.length > 0) {
    after(() => reembedBookmarks(affectedIds));
  }

  revalidateTaxonomyPaths();
  return { ok: true };
}

export async function deleteUnusedTags(): Promise<ActionResult<{ deleted: number }>> {
  await requireAdmin();

  const usedRows = await db
    .selectDistinct({ tagId: bookmarkTags.tagId })
    .from(bookmarkTags);
  const usedIds = usedRows.map((r) => r.tagId);

  const deleted = usedIds.length
    ? await db
        .delete(tags)
        .where(notInArray(tags.id, usedIds))
        .returning({ id: tags.id })
    : await db.delete(tags).returning({ id: tags.id });

  revalidateTaxonomyPaths();
  return { ok: true, data: { deleted: deleted.length } };
}
