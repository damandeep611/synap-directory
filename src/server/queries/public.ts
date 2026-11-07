import "server-only";
import { cache } from "react";
import { and, asc, count, desc, eq, ilike, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { db } from "@/db/drizzle";
import {
  appsAndTools,
  articles,
  bookmarkTags,
  bookmarks,
  categories,
  markdownPosts,
  sidebarSections,
  tags,
} from "@/db/schema/content";
import type { CategoryDTO, PromptDTO, ResourceDTO, SectionDTO, TagDTO } from "@/lib/types";
import {
  descriptionSql,
  imageUrlSql,
  isLiveLink,
  linkKindSql,
  linkTitleSql,
  urlSql,
} from "./resource-sql";

export const EXPLORE_ITEMS_PER_CATEGORY = 4;
export const PROMPTS_PAGE_SIZE = 30;

/**
 * Sidebar sections, their categories and live item counts.
 * Wrapped in React.cache so the layout, home page and dashboard share one fetch per request.
 */
export const getSidebarData = cache(async (): Promise<{ sections: SectionDTO[]; total: number }> => {
  const [sections, counts] = await Promise.all([
    db.query.sidebarSections.findMany({
      orderBy: [asc(sidebarSections.sortOrder), asc(sidebarSections.createdAt)],
      with: { categories: { orderBy: [asc(categories.name)] } },
    }),
    db
      .select({ categoryId: bookmarks.categoryId, count: count(bookmarks.id) })
      .from(bookmarks)
      .leftJoin(appsAndTools, eq(appsAndTools.bookmarkId, bookmarks.id))
      .leftJoin(articles, eq(articles.bookmarkId, bookmarks.id))
      .where(and(isLiveLink, isNotNull(bookmarks.categoryId)))
      .groupBy(bookmarks.categoryId),
  ]);

  const countMap = new Map<string, number>();
  for (const row of counts) if (row.categoryId) countMap.set(row.categoryId, Number(row.count));

  let total = 0;
  const result: SectionDTO[] = sections.map((s) => ({
    id: s.id,
    title: s.title,
    slug: s.slug,
    sortOrder: s.sortOrder,
    categories: s.categories.map((c): CategoryDTO => {
      const n = countMap.get(c.id) ?? 0;
      total += n;
      return {
        id: c.id,
        name: c.name,
        slug: c.slug,
        sectionId: c.sectionId,
        iconUrl: c.iconUrl,
        iconName: c.iconName,
        count: n,
      };
    }),
  }));

  return { sections: result, total };
});

/**
 * Home feed: the newest N links of every category in ONE query
 * (window function) instead of one query per category.
 */
export const getExploreFeed = cache(async (): Promise<Map<string, ResourceDTO[]>> => {
  const ranked = db
    .select({
      id: bookmarks.id,
      categoryId: bookmarks.categoryId,
      createdAt: bookmarks.createdAt,
      kind: linkKindSql.as("kind"),
      title: linkTitleSql.as("title"),
      description: descriptionSql.as("description"),
      url: urlSql.as("url"),
      imageUrl: imageUrlSql.as("image_url"),
      rn: sql<number>`row_number() over (partition by ${bookmarks.categoryId} order by ${bookmarks.createdAt} desc)`.as("rn"),
    })
    .from(bookmarks)
    .leftJoin(appsAndTools, eq(appsAndTools.bookmarkId, bookmarks.id))
    .leftJoin(articles, eq(articles.bookmarkId, bookmarks.id))
    .where(and(isLiveLink, isNotNull(bookmarks.categoryId)))
    .as("ranked");

  const rows = await db
    .select()
    .from(ranked)
    .where(lte(ranked.rn, EXPLORE_ITEMS_PER_CATEGORY))
    .orderBy(desc(ranked.createdAt));

  const byCategory = new Map<string, ResourceDTO[]>();
  for (const r of rows) {
    if (!r.categoryId) continue;
    const list = byCategory.get(r.categoryId) ?? [];
    list.push({
      id: r.id,
      kind: r.kind,
      title: r.title,
      description: r.description,
      url: r.url,
      imageUrl: r.imageUrl,
      createdAt: r.createdAt,
      tags: [],
    });
    byCategory.set(r.categoryId, list);
  }
  return byCategory;
});

/** Category page: category, its links (with tags) and its tag list, fetched in parallel. */
export const getCategoryPage = cache(async (slug: string) => {
  const [category, resources, tagRows] = await Promise.all([
    db.query.categories.findFirst({
      where: eq(categories.slug, slug),
      with: { section: true },
    }),
    db
      .select({
        id: bookmarks.id,
        kind: linkKindSql,
        title: linkTitleSql,
        description: descriptionSql,
        url: urlSql,
        imageUrl: imageUrlSql,
        createdAt: bookmarks.createdAt,
        tags: sql<TagDTO[]>`coalesce(
          json_agg(json_build_object('id', ${tags.id}, 'name', ${tags.name}, 'slug', ${tags.slug}))
          filter (where ${tags.id} is not null), '[]')`,
      })
      .from(bookmarks)
      .innerJoin(categories, and(eq(bookmarks.categoryId, categories.id), eq(categories.slug, slug)))
      .leftJoin(appsAndTools, eq(appsAndTools.bookmarkId, bookmarks.id))
      .leftJoin(articles, eq(articles.bookmarkId, bookmarks.id))
      .leftJoin(bookmarkTags, eq(bookmarkTags.bookmarkId, bookmarks.id))
      .leftJoin(tags, eq(tags.id, bookmarkTags.tagId))
      .where(isLiveLink)
      .groupBy(bookmarks.id, appsAndTools.id, articles.id)
      .orderBy(desc(bookmarks.createdAt)),
    db
      .select({ id: tags.id, name: tags.name, slug: tags.slug })
      .from(tags)
      .innerJoin(categories, eq(tags.categoryId, categories.id))
      .where(eq(categories.slug, slug))
      .orderBy(asc(tags.name)),
  ]);

  if (!category) return null;
  return { category, resources: resources as ResourceDTO[], tags: tagRows };
});

/** Escape LIKE wildcards so a search for "100%" doesn't match everything. */
function likePattern(q: string) {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/** Prompt Base: paginated, optionally filtered by title/description. */
export const getPrompts = cache(async (query: string | undefined, page: number) => {
  const q = query?.trim().slice(0, 100);
  const where = and(
    isNull(bookmarks.deletedAt),
    q ? or(ilike(markdownPosts.title, likePattern(q)), ilike(markdownPosts.description, likePattern(q))) : undefined,
  );

  const rows = await db
    .select({
      id: bookmarks.id,
      title: markdownPosts.title,
      description: markdownPosts.description,
      content: markdownPosts.content,
      createdAt: bookmarks.createdAt,
    })
    .from(markdownPosts)
    .innerJoin(bookmarks, eq(markdownPosts.bookmarkId, bookmarks.id))
    .where(where)
    .orderBy(desc(bookmarks.createdAt))
    .limit(PROMPTS_PAGE_SIZE + 1)
    .offset((page - 1) * PROMPTS_PAGE_SIZE);

  const hasMore = rows.length > PROMPTS_PAGE_SIZE;
  return { prompts: rows.slice(0, PROMPTS_PAGE_SIZE) as PromptDTO[], hasMore };
});

export const getPrompt = cache(async (bookmarkId: string): Promise<PromptDTO | null> => {
  const [row] = await db
    .select({
      id: bookmarks.id,
      title: markdownPosts.title,
      description: markdownPosts.description,
      content: markdownPosts.content,
      createdAt: bookmarks.createdAt,
    })
    .from(markdownPosts)
    .innerJoin(bookmarks, eq(markdownPosts.bookmarkId, bookmarks.id))
    .where(and(eq(bookmarks.id, bookmarkId), isNull(bookmarks.deletedAt)))
    .limit(1);
  return row ?? null;
});
