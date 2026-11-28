import { asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/drizzle";
import {
  bookmarks,
  bookmarkTags,
  categories,
  kinds,
  suggestions,
  tags,
} from "@/db/schema/content";
import type { QuickAddTag } from "@/lib/queries/quick-add";

export type ManageBookmarkRow = {
  id: string;
  title: string;
  url: string | null;
  domain: string | null;
  notes: string | null;
  content: string | null;
  kindId: string;
  kindName: string;
  kindSlug: string;
  kindHasContent: boolean;
  categoryId: string | null;
  categoryName: string | null;
  categoryPath: string | null;
  topCategoryIcon: string | null;
  topCategoryColor: string | null;
  visibility: "public" | "pro";
  createdAt: string;
  tags: string[];
  needsAttention: boolean;
  addedThisWeek: boolean;
};

export type ManageKindOption = {
  id: string;
  name: string;
  slug: string;
  icon: string;
  hasContent: boolean;
};

export type ManageCategoryOption = {
  id: string;
  parentId: string | null;
  scope: "library" | "prompts";
  name: string;
  path: string;
  depth: number;
  topIcon: string | null;
  topColor: string | null;
};

export type ManageSuggestionRow = {
  id: string;
  url: string;
  note: string | null;
  email: string | null;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  reviewedAt: string | null;
};

export type ManageData = {
  bookmarks: ManageBookmarkRow[];
  suggestions: ManageSuggestionRow[];
  kinds: ManageKindOption[];
  categories: ManageCategoryOption[];
  tags: QuickAddTag[];
  recentTagSlugs: string[];
  counts: {
    all: number;
    attention: number;
    recent: number;
    suggestions: number;
  };
};

export async function getManageData(): Promise<ManageData> {
  const [
    bookmarkRows,
    bookmarkTagRows,
    kindRows,
    categoryRows,
    tagRows,
    recentRows,
    suggestionRows,
  ] = await Promise.all([
      db
        .select({
          id: bookmarks.id,
          title: bookmarks.title,
          url: bookmarks.url,
          domain: bookmarks.domain,
          notes: bookmarks.notes,
          content: bookmarks.content,
          kindId: bookmarks.kindId,
          kindName: kinds.name,
          kindSlug: kinds.slug,
          kindHasContent: kinds.hasContent,
          categoryId: bookmarks.categoryId,
          visibility: bookmarks.visibility,
          createdAt: bookmarks.createdAt,
        })
        .from(bookmarks)
        .innerJoin(kinds, eq(bookmarks.kindId, kinds.id))
        .orderBy(desc(bookmarks.createdAt)),

      db
        .select({
          bookmarkId: bookmarkTags.bookmarkId,
          slug: tags.slug,
        })
        .from(bookmarkTags)
        .innerJoin(tags, eq(bookmarkTags.tagId, tags.id))
        .orderBy(asc(tags.slug)),

      db
        .select({
          id: kinds.id,
          name: kinds.name,
          slug: kinds.slug,
          icon: kinds.icon,
          hasContent: kinds.hasContent,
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
          icon: categories.icon,
          color: categories.color,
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
        })
        .from(bookmarkTags)
        .innerJoin(tags, eq(bookmarkTags.tagId, tags.id))
        .innerJoin(bookmarks, eq(bookmarkTags.bookmarkId, bookmarks.id))
        .orderBy(desc(bookmarks.createdAt))
        .limit(30),

      db
        .select({
          id: suggestions.id,
          url: suggestions.url,
          note: suggestions.note,
          email: suggestions.email,
          status: suggestions.status,
          createdAt: suggestions.createdAt,
          reviewedAt: suggestions.reviewedAt,
        })
        .from(suggestions)
        .orderBy(desc(suggestions.createdAt)),
    ]);

  const catById = new Map(categoryRows.map((c) => [c.id, c]));
  const getRoot = (id: string) => {
    let curr = catById.get(id);
    const seen = new Set<string>();
    while (curr?.parentId && !seen.has(curr.id)) {
      seen.add(curr.id);
      const parent = catById.get(curr.parentId);
      if (!parent) break;
      curr = parent;
    }
    return curr ?? null;
  };

  const categoryOptions: ManageCategoryOption[] = categoryRows.map((c) => {
    const root = getRoot(c.id);
    return {
      id: c.id,
      parentId: c.parentId,
      scope: c.scope,
      name: c.name,
      path: c.path,
      depth: c.path.split(" / ").length,
      topIcon: root?.icon ?? null,
      topColor: root?.color ?? null,
    };
  });

  const catOptionById = new Map(categoryOptions.map((c) => [c.id, c]));

  const tagsByBookmark = new Map<string, string[]>();
  for (const row of bookmarkTagRows) {
    const list = tagsByBookmark.get(row.bookmarkId);
    if (list) {
      list.push(row.slug);
    } else {
      tagsByBookmark.set(row.bookmarkId, [row.slug]);
    }
  }

  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  let attentionCount = 0;
  let recentCount = 0;

  const formattedBookmarks: ManageBookmarkRow[] = bookmarkRows.map((b) => {
    const cat = b.categoryId ? catOptionById.get(b.categoryId) ?? null : null;
    const rowTags = tagsByBookmark.get(b.id) ?? [];
    const hasNotes = Boolean(b.notes && b.notes.trim().length > 0);
    const needsAttention = !b.categoryId || rowTags.length === 0 || !hasNotes;
    const addedThisWeek = b.createdAt.getTime() >= weekAgo;

    if (needsAttention) attentionCount += 1;
    if (addedThisWeek) recentCount += 1;

    return {
      id: b.id,
      title: b.title,
      url: b.url,
      domain: b.domain,
      notes: b.notes,
      content: b.content,
      kindId: b.kindId,
      kindName: b.kindName,
      kindSlug: b.kindSlug,
      kindHasContent: b.kindHasContent,
      categoryId: b.categoryId,
      categoryName: cat?.name ?? null,
      categoryPath: cat?.path ?? null,
      topCategoryIcon: cat?.topIcon ?? null,
      topCategoryColor: cat?.topColor ?? null,
      visibility: b.visibility,
      createdAt: b.createdAt.toISOString(),
      tags: rowTags,
      needsAttention,
      addedThisWeek,
    };
  });

  const recentTagSlugs: string[] = [];
  const seenRecent = new Set<string>();
  for (const r of recentRows) {
    if (!seenRecent.has(r.slug)) {
      seenRecent.add(r.slug);
      recentTagSlugs.push(r.slug);
      if (recentTagSlugs.length >= 5) break;
    }
  }

  const formattedSuggestions: ManageSuggestionRow[] = suggestionRows.map((s) => ({
    id: s.id,
    url: s.url,
    note: s.note,
    email: s.email,
    status: s.status,
    createdAt: s.createdAt.toISOString(),
    reviewedAt: s.reviewedAt ? s.reviewedAt.toISOString() : null,
  }));

  const pendingSuggestionsCount = formattedSuggestions.filter(
    (s) => s.status === "pending"
  ).length;

  return {
    bookmarks: formattedBookmarks,
    suggestions: formattedSuggestions,
    kinds: kindRows,
    categories: categoryOptions,
    tags: tagRows,
    recentTagSlugs,
    counts: {
      all: formattedBookmarks.length,
      attention: attentionCount,
      recent: recentCount,
      suggestions: pendingSuggestionsCount,
    },
  };
}
