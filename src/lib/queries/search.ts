import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { bookmarks, categories, kinds } from "@/db/schema/content";
import type { Viewer } from "@/lib/viewer";

export type QuickSearchBookmark = {
  id: string;
  title: string;
  url: string | null;
  domain: string | null;
  visibility: "public" | "pro";
  kindName: string;
  categoryBreadcrumb: string | null;
  categoryIcon: string | null;
  categoryColor: string | null;
};

export type QuickSearchCategory = {
  id: string;
  name: string;
  path: string;
  parentName: string | null;
  icon: string | null;
  color: string | null;
  bookmarkCount: number;
};

export type QuickSearchPrompt = {
  id: string;
  title: string;
  visibility: "public" | "pro";
  kindName: string;
  categoryName: string | null;
};

export type QuickSearchResult = {
  bookmarks: QuickSearchBookmark[];
  categories: QuickSearchCategory[];
  prompts: QuickSearchPrompt[];
};

export async function quickSearch(
  viewer: Viewer,
  rawQuery: string
): Promise<QuickSearchResult> {
  const q = rawQuery.trim();
  if (!q) {
    return { bookmarks: [], categories: [], prompts: [] };
  }

  const visFilter = viewer.canSeePro
    ? undefined
    : eq(bookmarks.visibility, "public");

  const ftsMatch = sql`${bookmarks.searchTsv} @@ websearch_to_tsquery('english', ${q})`;
  const titleIlike = ilike(bookmarks.title, `%${q}%`);
  const textMatch = or(ftsMatch, titleIlike);
  const rankExpr = sql`ts_rank(${bookmarks.searchTsv}, websearch_to_tsquery('english', ${q}))`;
  const prefixExpr = sql`CASE WHEN lower(${bookmarks.title}) LIKE ${q.toLowerCase() + "%"} THEN 1 ELSE 0 END`;

  const [allCategories, bookmarkRows, promptRows, visibleCategoryCounts] =
    await Promise.all([
      db
        .select({
          id: categories.id,
          parentId: categories.parentId,
          scope: categories.scope,
          name: categories.name,
          path: categories.path,
          icon: categories.icon,
          color: categories.color,
        })
        .from(categories),
      db
        .select({
          id: bookmarks.id,
          title: bookmarks.title,
          url: bookmarks.url,
          domain: bookmarks.domain,
          visibility: bookmarks.visibility,
          categoryId: bookmarks.categoryId,
          kindName: kinds.name,
        })
        .from(bookmarks)
        .innerJoin(kinds, eq(bookmarks.kindId, kinds.id))
        .where(and(eq(kinds.hasContent, false), visFilter, textMatch))
        .orderBy(desc(prefixExpr), desc(rankExpr), desc(bookmarks.clickCount))
        .limit(5),
      db
        .select({
          id: bookmarks.id,
          title: bookmarks.title,
          visibility: bookmarks.visibility,
          categoryId: bookmarks.categoryId,
          kindName: kinds.name,
        })
        .from(bookmarks)
        .innerJoin(kinds, eq(bookmarks.kindId, kinds.id))
        .where(and(eq(kinds.hasContent, true), visFilter, textMatch))
        .orderBy(desc(prefixExpr), desc(rankExpr), desc(bookmarks.copyCount))
        .limit(5),
      db
        .select({
          categoryId: bookmarks.categoryId,
          count: sql<number>`count(*)::int`,
        })
        .from(bookmarks)
        .where(visFilter)
        .groupBy(bookmarks.categoryId),
    ]);

  const catById = new Map(allCategories.map((c) => [c.id, c]));
  const directCountByCatId = new Map<string, number>();
  for (const row of visibleCategoryCounts) {
    if (row.categoryId) {
      directCountByCatId.set(row.categoryId, row.count);
    }
  }

  function getCategoryMeta(catId: string | null) {
    if (!catId) {
      return {
        breadcrumb: null,
        topIcon: null,
        topColor: null,
        name: null,
      };
    }
    const names: string[] = [];
    let cur = catById.get(catId);
    const leafName = cur?.name ?? null;
    let topIcon: string | null = null;
    let topColor: string | null = null;
    while (cur) {
      names.unshift(cur.name);
      if (!cur.parentId) {
        topIcon = cur.icon;
        topColor = cur.color;
      }
      cur = cur.parentId ? catById.get(cur.parentId) : undefined;
    }
    return {
      breadcrumb: names.join(" / "),
      topIcon,
      topColor,
      name: leafName,
    };
  }

  // Compute subtree bookmark counts for library categories
  const libraryCats = allCategories.filter((c) => c.scope === "library");
  const lowerQ = q.toLowerCase();
  const matchedCategories: QuickSearchCategory[] = libraryCats
    .filter((c) => c.name.toLowerCase().includes(lowerQ))
    .slice(0, 5)
    .map((c) => {
      const parent = c.parentId ? catById.get(c.parentId) : undefined;
      const meta = getCategoryMeta(c.id);
      // Sum direct counts of c and any descendants whose path starts with c.path + "/"
      const prefix = `${c.path}/`;
      let totalCount = directCountByCatId.get(c.id) ?? 0;
      for (const other of libraryCats) {
        if (other.path.startsWith(prefix)) {
          totalCount += directCountByCatId.get(other.id) ?? 0;
        }
      }
      return {
        id: c.id,
        name: c.name,
        path: c.path,
        parentName: parent?.name ?? null,
        icon: meta.topIcon,
        color: meta.topColor,
        bookmarkCount: totalCount,
      };
    });

  const mappedBookmarks: QuickSearchBookmark[] = bookmarkRows.map((b) => {
    const meta = getCategoryMeta(b.categoryId);
    return {
      id: b.id,
      title: b.title,
      url: b.url,
      domain: b.domain,
      visibility: b.visibility,
      kindName: b.kindName,
      categoryBreadcrumb: meta.breadcrumb,
      categoryIcon: meta.topIcon,
      categoryColor: meta.topColor,
    };
  });

  const mappedPrompts: QuickSearchPrompt[] = promptRows.map((p) => {
    const meta = getCategoryMeta(p.categoryId);
    return {
      id: p.id,
      title: p.title,
      visibility: p.visibility,
      kindName: p.kindName,
      categoryName: meta.name,
    };
  });

  return {
    bookmarks: mappedBookmarks,
    categories: matchedCategories,
    prompts: mappedPrompts,
  };
}
