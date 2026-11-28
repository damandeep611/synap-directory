import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db/drizzle";
import {
  bookmarks,
  bookmarkTags,
  categories,
  kinds,
} from "@/db/schema/content";
import type { Viewer } from "@/lib/viewer";

export type HomeRecentBookmark = {
  id: string;
  title: string;
  url: string | null;
  domain: string | null;
  description: string | null;
  imageUrl: string | null;
  kindName: string;
  createdAt: string;
};

export type HomeBrowseCategory = {
  id: string;
  name: string;
  slug: string;
  path: string;
  icon: string | null;
  color: string | null;
  count: number;
  childSummary: string;
};

export type HomeData = {
  bookmarkCount: number;
  tagCount: number;
  recent: HomeRecentBookmark[];
  categories: HomeBrowseCategory[];
};

export async function getHomeData(viewer: Viewer): Promise<HomeData> {
  const visWhere = viewer.canSeePro
    ? undefined
    : eq(bookmarks.visibility, "public");

  const [
    countsRows,
    recentRows,
    allCategories,
    categoryCountsRows,
  ] = await Promise.all([
    db
      .select({
        bookmarkCount: sql<number>`(SELECT count(*)::int FROM ${bookmarks} WHERE ${visWhere ?? sql`true`})`,
        tagCount: sql<number>`(SELECT count(distinct ${bookmarkTags.tagId})::int FROM ${bookmarkTags} INNER JOIN ${bookmarks} ON ${eq(bookmarkTags.bookmarkId, bookmarks.id)} WHERE ${visWhere ?? sql`true`})`,
      })
      .from(sql`(SELECT 1) AS _counts`),
    db
      .select({
        id: bookmarks.id,
        title: bookmarks.title,
        url: bookmarks.url,
        domain: bookmarks.domain,
        description: bookmarks.description,
        imageUrl: bookmarks.imageUrl,
        kindName: kinds.name,
        createdAt: bookmarks.createdAt,
      })
      .from(bookmarks)
      .innerJoin(kinds, eq(bookmarks.kindId, kinds.id))
      .where(and(eq(kinds.hasContent, false), visWhere))
      .orderBy(desc(bookmarks.createdAt))
      .limit(4),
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
  ]);

  const directCountMap = new Map<string, number>();
  for (const row of categoryCountsRows) {
    if (row.categoryId) {
      directCountMap.set(row.categoryId, Number(row.count));
    }
  }

  const childrenMap = new Map<string, typeof allCategories>();
  for (const cat of allCategories) {
    if (cat.parentId) {
      const list = childrenMap.get(cat.parentId) ?? [];
      list.push(cat);
      childrenMap.set(cat.parentId, list);
    }
  }

  function getSubtreeCount(catId: string): number {
    let sum = directCountMap.get(catId) ?? 0;
    const children = childrenMap.get(catId) ?? [];
    for (const child of children) {
      sum += getSubtreeCount(child.id);
    }
    return sum;
  }

  const topCategories: HomeBrowseCategory[] = allCategories
    .filter((c) => !c.parentId)
    .map((c) => {
      const children = childrenMap.get(c.id) ?? [];
      return {
        id: c.id,
        name: c.name,
        slug: c.slug,
        path: c.path,
        icon: c.icon,
        color: c.color,
        count: getSubtreeCount(c.id),
        childSummary: children.map((ch) => ch.name).join(", "),
      };
    });

  return {
    bookmarkCount: Number(countsRows[0]?.bookmarkCount ?? 0),
    tagCount: Number(countsRows[0]?.tagCount ?? 0),
    recent: recentRows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
    categories: topCategories,
  };
}
