import { asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/drizzle";
import {
  bookmarks,
  bookmarkTags,
  categories,
  kinds,
  tags,
} from "@/db/schema/content";

export type QuickAddKind = {
  id: string;
  name: string;
  slug: string;
  icon: string;
  hasContent: boolean;
  urlPattern: string | null;
};

export type QuickAddCategory = {
  id: string;
  parentId: string | null;
  scope: "library" | "prompts";
  name: string;
  path: string;
  depth: number;
};

export type QuickAddTag = {
  id: string;
  name: string;
  slug: string;
  count: number;
};

export type QuickAddData = {
  kinds: QuickAddKind[];
  categories: QuickAddCategory[];
  tags: QuickAddTag[];
  recentTagSlugs: string[];
};

export async function getQuickAddData(): Promise<QuickAddData> {
  const [kindRows, categoryRows, tagRows, recentRows] = await Promise.all([
    db
      .select({
        id: kinds.id,
        name: kinds.name,
        slug: kinds.slug,
        icon: kinds.icon,
        hasContent: kinds.hasContent,
        urlPattern: kinds.urlPattern,
      })
      .from(kinds)
      .orderBy(asc(kinds.sortOrder), asc(kinds.name)),

    db
      .select({
        id: categories.id,
        parentId: categories.parentId,
        scope: categories.scope,
        name: categories.name,
        path: categories.path,
      })
      .from(categories)
      .orderBy(asc(categories.sortOrder), asc(categories.name)),

    db
      .select({
        id: tags.id,
        name: tags.name,
        slug: tags.slug,
        count: sql<number>`count(${bookmarkTags.bookmarkId})::int`,
      })
      .from(tags)
      .leftJoin(bookmarkTags, eq(tags.id, bookmarkTags.tagId))
      .groupBy(tags.id, tags.name, tags.slug)
      .orderBy(desc(sql`count(${bookmarkTags.bookmarkId})`), asc(tags.name)),

    db
      .select({
        slug: tags.slug,
        createdAt: bookmarks.createdAt,
      })
      .from(bookmarkTags)
      .innerJoin(tags, eq(bookmarkTags.tagId, tags.id))
      .innerJoin(bookmarks, eq(bookmarkTags.bookmarkId, bookmarks.id))
      .orderBy(desc(bookmarks.createdAt))
      .limit(30),
  ]);

  const recentTagSlugs: string[] = [];
  const seenRecent = new Set<string>();
  for (const r of recentRows) {
    if (!seenRecent.has(r.slug)) {
      seenRecent.add(r.slug);
      recentTagSlugs.push(r.slug);
      if (recentTagSlugs.length >= 5) break;
    }
  }

  return {
    kinds: kindRows,
    categories: categoryRows.map((c) => ({
      ...c,
      depth: c.path.split("/").length - 1,
    })),
    tags: tagRows.map((t) => ({
      ...t,
      count: Number(t.count),
    })),
    recentTagSlugs,
  };
}
