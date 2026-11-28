import { and, desc, eq, gte, isNotNull, isNull, notExists, or, sql } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { bookmarks, bookmarkTags, categories, kinds } from "@/db/schema/content";
import type { Viewer } from "@/lib/viewer";

export type SidebarCategoryNode = {
  id: string;
  name: string;
  slug: string;
  path: string;
  icon: string | null;
  color: string | null;
  count: number;
  children: SidebarCategoryNode[];
};

export type SidebarPinnedBookmark = {
  id: string;
  title: string;
  url: string;
  domain: string | null;
};

export type SidebarData = {
  categories: SidebarCategoryNode[];
  libraryCount: number;
  promptCount: number;
  recentCount: number;
  pinned: SidebarPinnedBookmark[];
  needsAttentionCount: number;
};

function visibilityCondition(viewer: Viewer) {
  return viewer.canSeePro ? undefined : eq(bookmarks.visibility, "public");
}

export async function getSidebarData(viewer: Viewer): Promise<SidebarData> {
  const visWhere = visibilityCondition(viewer);

  const [allCategories, categoryCountsRows, countsRow, pinnedRows, needsAttentionRows] =
    await Promise.all([
      db
        .select({
          id: categories.id,
          parentId: categories.parentId,
          name: categories.name,
          slug: categories.slug,
          path: categories.path,
          icon: categories.icon,
          color: categories.color,
          sortOrder: categories.sortOrder,
        })
        .from(categories)
        .where(eq(categories.scope, "library"))
        .orderBy(categories.sortOrder, categories.name),

      db
        .select({
          categoryId: bookmarks.categoryId,
          count: sql<number>`count(*)::int`,
        })
        .from(bookmarks)
        .where(and(visWhere, isNotNull(bookmarks.categoryId)))
        .groupBy(bookmarks.categoryId),

      db
        .select({
          libraryCount: sql<number>`count(*) filter (where ${kinds.hasContent} = false)::int`,
          promptCount: sql<number>`count(*) filter (where ${kinds.hasContent} = true)::int`,
          recentCount: sql<number>`count(*) filter (where ${kinds.hasContent} = false and ${bookmarks.createdAt} >= ${new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)})::int`,
        })
        .from(bookmarks)
        .innerJoin(kinds, eq(bookmarks.kindId, kinds.id))
        .where(visWhere),

      db
        .select({
          id: bookmarks.id,
          title: bookmarks.title,
          url: bookmarks.url,
          domain: bookmarks.domain,
        })
        .from(bookmarks)
        .where(and(visWhere, isNotNull(bookmarks.pinnedAt), isNotNull(bookmarks.url)))
        .orderBy(desc(bookmarks.pinnedAt))
        .limit(5),

      viewer.isAdmin
        ? db
            .select({ count: sql<number>`count(*)::int` })
            .from(bookmarks)
            .where(
              or(
                isNull(bookmarks.categoryId),
                isNull(bookmarks.notes),
                eq(bookmarks.notes, ""),
                notExists(
                  db
                    .select({ one: sql`1` })
                    .from(bookmarkTags)
                    .where(eq(bookmarkTags.bookmarkId, bookmarks.id))
                )
              )
            )
        : Promise.resolve([{ count: 0 }]),
    ]);

  // Unused import guard
  void gte;

  const directCountMap = new Map<string, number>();
  for (const row of categoryCountsRows) {
    if (row.categoryId) {
      directCountMap.set(row.categoryId, Number(row.count));
    }
  }

  const nodeMap = new Map<string, SidebarCategoryNode>();
  for (const cat of allCategories) {
    nodeMap.set(cat.id, {
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      path: cat.path,
      icon: cat.icon,
      color: cat.color,
      count: directCountMap.get(cat.id) ?? 0,
      children: [],
    });
  }

  const roots: SidebarCategoryNode[] = [];
  for (const cat of allCategories) {
    const node = nodeMap.get(cat.id)!;
    if (cat.parentId && nodeMap.has(cat.parentId)) {
      nodeMap.get(cat.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  // Roll up descendant counts into parents
  function sumCounts(node: SidebarCategoryNode): number {
    let total = node.count;
    for (const child of node.children) {
      total += sumCounts(child);
    }
    node.count = total;
    return total;
  }
  for (const root of roots) {
    sumCounts(root);
  }

  return {
    categories: roots,
    libraryCount: Number(countsRow[0]?.libraryCount ?? 0),
    promptCount: Number(countsRow[0]?.promptCount ?? 0),
    recentCount: Number(countsRow[0]?.recentCount ?? 0),
    pinned: pinnedRows
      .filter((p): p is { id: string; title: string; url: string; domain: string | null } =>
        Boolean(p.url)
      ),
    needsAttentionCount: Number(needsAttentionRows[0]?.count ?? 0),
  };
}
