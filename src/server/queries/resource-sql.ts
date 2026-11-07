import "server-only";
import { and, isNotNull, isNull, or, sql } from "drizzle-orm";
import { appsAndTools, articles, bookmarks, markdownPosts } from "@/db/schema/content";
import type { ResourceKind } from "@/lib/types";

/*
 * One place that knows how to read a polymorphic bookmark.
 * Queries LEFT JOIN apps_and_tools + articles (+ markdown_posts where needed)
 * and use these expressions instead of re-implementing the if/else chain.
 */

export const kindSql = sql<ResourceKind | "post">`case
  when ${articles.id} is not null then 'article'
  when ${markdownPosts.id} is not null then 'post'
  else 'tool' end`;

export const linkKindSql = sql<ResourceKind>`case when ${articles.id} is not null then 'article' else 'tool' end`;

export const titleSql = sql<string>`coalesce(${appsAndTools.toolName}, ${articles.title}, ${markdownPosts.title}, 'Untitled')`;
export const linkTitleSql = sql<string>`coalesce(${appsAndTools.toolName}, ${articles.title}, 'Untitled')`;
export const descriptionSql = sql<string>`coalesce(${appsAndTools.description}, ${articles.description}, '')`;
export const urlSql = sql<string>`coalesce(${appsAndTools.url}, ${articles.url}, '')`;
export const imageUrlSql = sql<string | null>`coalesce(${appsAndTools.imageUrl}, ${articles.imageUrl})`;

/** Not in the recycle bin and is a link/article (prompts live only on /prompts). */
export const isLiveLink = and(
  isNull(bookmarks.deletedAt),
  or(isNotNull(appsAndTools.id), isNotNull(articles.id)),
);
