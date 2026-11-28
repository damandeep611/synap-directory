import { and, desc, eq, ilike, inArray, isNotNull, like, or, sql } from "drizzle-orm";
import { db } from "@/db/drizzle";
import {
  bookmarks,
  bookmarkTags,
  categories,
  kinds,
  tags,
} from "@/db/schema/content";
import { embed } from "@/lib/ai/gemini";
import type { Viewer } from "@/lib/viewer";

export type HybridSearchItem = {
  id: string;
  title: string;
  url: string | null;
  domain: string | null;
  kindName: string;
  kindSlug: string;
  hasContent: boolean;
  categoryPath: string | null;
  categoryBreadcrumb: string | null;
  categoryIcon: string | null;
  categoryColor: string | null;
  description: string | null;
  notes: string | null;
  imageUrl: string | null;
  tags: string[];
  visibility: "public" | "pro";
};

export type HybridSearchResult = {
  items: HybridSearchItem[];
  degraded: boolean;
  totalCount: number;
};

const MAX_CACHE_SIZE = 200;
const queryEmbeddingCache = new Map<string, number[]>();

function getCachedQueryEmbedding(key: string): number[] | undefined {
  const hit = queryEmbeddingCache.get(key);
  if (!hit) return undefined;
  queryEmbeddingCache.delete(key);
  queryEmbeddingCache.set(key, hit);
  return hit;
}

function setCachedQueryEmbedding(key: string, vec: number[]) {
  if (queryEmbeddingCache.has(key)) {
    queryEmbeddingCache.delete(key);
  } else if (queryEmbeddingCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = queryEmbeddingCache.keys().next().value;
    if (oldestKey !== undefined) {
      queryEmbeddingCache.delete(oldestKey);
    }
  }
  queryEmbeddingCache.set(key, vec);
}

async function getQueryEmbedding(query: string): Promise<number[]> {
  const key = query.trim().toLowerCase();
  const cached = getCachedQueryEmbedding(key);
  if (cached) return cached;

  const vec = await embed(query.trim(), "RETRIEVAL_QUERY");
  setCachedQueryEmbedding(key, vec);
  return vec;
}

export async function hybridSearch(
  viewer: Viewer,
  rawQuery: string,
  options: { limit?: number; scope?: string } = {}
): Promise<HybridSearchResult> {
  const q = rawQuery.trim();
  const limit = options.limit ?? 10;
  const scope = options.scope?.trim() || undefined;

  if (!q) {
    return { items: [], degraded: false, totalCount: 0 };
  }

  const visWhere = viewer.canSeePro
    ? undefined
    : eq(bookmarks.visibility, "public");

  const scopeWhere = scope
    ? or(eq(categories.path, scope), like(categories.path, `${scope}/%`))
    : undefined;

  const ftsMatch = sql`${bookmarks.searchTsv} @@ websearch_to_tsquery('english', ${q})`;
  const titleMatch = ilike(bookmarks.title, `%${q}%`);
  const rankExpr = sql`ts_rank(${bookmarks.searchTsv}, websearch_to_tsquery('english', ${q}))`;

  const keywordPromise = db
    .select({ id: bookmarks.id })
    .from(bookmarks)
    .leftJoin(categories, eq(bookmarks.categoryId, categories.id))
    .where(and(visWhere, scopeWhere, or(ftsMatch, titleMatch)))
    .orderBy(desc(rankExpr), desc(bookmarks.clickCount))
    .limit(30)
    .execute();

  let degraded = false;
  let vectorPromise: Promise<{ id: string }[]>;

  try {
    const queryVec = await getQueryEmbedding(q);
    const vecLiteral = `[${queryVec.join(",")}]`;
    const distanceExpr = sql`${bookmarks.embedding} <=> ${vecLiteral}::vector`;

    vectorPromise = db
      .select({ id: bookmarks.id })
      .from(bookmarks)
      .leftJoin(categories, eq(bookmarks.categoryId, categories.id))
      .where(and(visWhere, scopeWhere, isNotNull(bookmarks.embedding)))
      .orderBy(distanceExpr)
      .limit(30)
      .execute();
  } catch (err) {
    console.warn("Hybrid search embedding failed, falling back to keyword-only:", err);
    degraded = true;
    vectorPromise = Promise.resolve([]);
  }

  const [keywordRows, vectorRows] = await Promise.all([
    keywordPromise,
    vectorPromise,
  ]);

  const scores = new Map<string, number>();
  keywordRows.forEach((row, index) => {
    const rank = index + 1;
    scores.set(row.id, (scores.get(row.id) ?? 0) + 1 / (60 + rank));
  });
  vectorRows.forEach((row, index) => {
    const rank = index + 1;
    scores.set(row.id, (scores.get(row.id) ?? 0) + 1 / (60 + rank));
  });

  const sortedIds = Array.from(scores.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);

  const topIds = sortedIds.slice(0, limit);
  if (topIds.length === 0) {
    return { items: [], degraded, totalCount: 0 };
  }

  const [allCategories, bookmarkRows, tagRows] = await Promise.all([
    db
      .select({
        id: categories.id,
        parentId: categories.parentId,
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
        description: bookmarks.description,
        notes: bookmarks.notes,
        imageUrl: bookmarks.imageUrl,
        visibility: bookmarks.visibility,
        categoryId: bookmarks.categoryId,
        kindName: kinds.name,
        kindSlug: kinds.slug,
        hasContent: kinds.hasContent,
      })
      .from(bookmarks)
      .innerJoin(kinds, eq(bookmarks.kindId, kinds.id))
      .where(and(visWhere, inArray(bookmarks.id, topIds))),
    db
      .select({
        bookmarkId: bookmarkTags.bookmarkId,
        tagName: tags.name,
      })
      .from(bookmarkTags)
      .innerJoin(tags, eq(bookmarkTags.tagId, tags.id))
      .where(inArray(bookmarkTags.bookmarkId, topIds)),
  ]);

  const catById = new Map(allCategories.map((c) => [c.id, c]));
  const tagsByBookmark = new Map<string, string[]>();
  for (const row of tagRows) {
    const list = tagsByBookmark.get(row.bookmarkId) ?? [];
    list.push(row.tagName);
    tagsByBookmark.set(row.bookmarkId, list);
  }

  function getCategoryMeta(catId: string | null) {
    if (!catId) {
      return {
        path: null,
        breadcrumb: null,
        topIcon: null,
        topColor: null,
      };
    }
    const leaf = catById.get(catId);
    const names: string[] = [];
    let cur = leaf;
    let topIcon: string | null = null;
    let topColor: string | null = null;
    const visited = new Set<string>();
    while (cur && !visited.has(cur.id)) {
      visited.add(cur.id);
      names.unshift(cur.name);
      if (!cur.parentId) {
        topIcon = cur.icon;
        topColor = cur.color;
      }
      cur = cur.parentId ? catById.get(cur.parentId) : undefined;
    }
    return {
      path: leaf?.path ?? null,
      breadcrumb: names.length > 0 ? names.join(" / ") : null,
      topIcon,
      topColor,
    };
  }

  const rowById = new Map(bookmarkRows.map((r) => [r.id, r]));
  const items: HybridSearchItem[] = [];

  for (const id of topIds) {
    const row = rowById.get(id);
    if (!row) continue;
    const cat = getCategoryMeta(row.categoryId);
    items.push({
      id: row.id,
      title: row.title,
      url: row.url,
      domain: row.domain,
      kindName: row.kindName,
      kindSlug: row.kindSlug,
      hasContent: row.hasContent,
      categoryPath: cat.path,
      categoryBreadcrumb: cat.breadcrumb,
      categoryIcon: cat.topIcon,
      categoryColor: cat.topColor,
      description: row.description,
      notes: row.notes,
      imageUrl: row.imageUrl,
      tags: tagsByBookmark.get(row.id) ?? [],
      visibility: row.visibility,
    });
  }

  return {
    items,
    degraded,
    totalCount: sortedIds.length,
  };
}
