import "server-only";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { appsAndTools, articles, bookmarks, resourceTypes } from "@/db/schema/content";
import { duplicateKey } from "@/lib/url";

export const RESOURCE_TYPE_NAMES = {
  tool: "Tool",
  article: "Article",
  post: "Post",
} as const;

export type ResourceTypeSlug = keyof typeof RESOURCE_TYPE_NAMES;

/** Returns the id of a resource type, creating the row the first time it is needed. */
export async function getResourceTypeId(slug: ResourceTypeSlug): Promise<string> {
  await db
    .insert(resourceTypes)
    .values({ id: randomUUID(), name: RESOURCE_TYPE_NAMES[slug], slug })
    .onConflictDoNothing({ target: resourceTypes.slug });
  const [row] = await db.select({ id: resourceTypes.id }).from(resourceTypes).where(eq(resourceTypes.slug, slug));
  return row.id;
}

export interface ExistingLink {
  bookmarkId: string;
  title: string;
  inRecycleBin: boolean;
}

/** Exact-URL duplicate check across links and articles (including the recycle bin). */
export async function findExistingLink(url: string): Promise<ExistingLink | null> {
  const key = duplicateKey(url);
  const [tool] = await db
    .select({ bookmarkId: bookmarks.id, title: appsAndTools.toolName, deletedAt: bookmarks.deletedAt })
    .from(appsAndTools)
    .innerJoin(bookmarks, eq(bookmarks.id, appsAndTools.bookmarkId))
    .where(eq(appsAndTools.url, key))
    .limit(1);
  const hit =
    tool ??
    (
      await db
        .select({ bookmarkId: bookmarks.id, title: articles.title, deletedAt: bookmarks.deletedAt })
        .from(articles)
        .innerJoin(bookmarks, eq(bookmarks.id, articles.bookmarkId))
        .where(eq(articles.url, key))
        .limit(1)
    )[0];

  if (!hit) return null;
  return { bookmarkId: hit.bookmarkId, title: hit.title, inRecycleBin: hit.deletedAt !== null };
}

/** Postgres unique-violation (e.g. two saves of the same URL racing). */
export function isUniqueViolation(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
}
