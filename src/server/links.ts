import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { db } from "@/db/drizzle";
import { appsAndTools, articles, bookmarkTags, bookmarks, categories, tags } from "@/db/schema/content";
import { duplicateKey } from "@/lib/url";
import { findExistingLink, getResourceTypeId, isUniqueViolation } from "./bookmark-helpers";

export interface NewLink {
  url: string;
  kind: "tool" | "article";
  categoryId: string;
  title: string;
  description?: string;
  imageUrl?: string;
  tagIds?: string[];
}

export type InsertLinkResult = { ok: true; bookmarkId: string } | { ok: false; error: string };

/**
 * Inserts a link/article: duplicate check, category + tag ownership check,
 * then bookmark + extension + tags in ONE transaction (neon-http batch).
 * Callers must check auth.
 */
export async function insertLink(input: NewLink): Promise<InsertLinkResult> {
  const url = duplicateKey(input.url);

  const existing = await findExistingLink(url);
  if (existing) {
    return {
      ok: false,
      error: existing.inRecycleBin
        ? `Already saved as "${existing.title}" (in the recycle bin, restore it instead)`
        : `Already saved as "${existing.title}"`,
    };
  }

  const [category] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.id, input.categoryId));
  if (!category) return { ok: false, error: "Category not found" };

  const tagIds = input.tagIds ?? [];
  const validTagIds = tagIds.length
    ? (
        await db
          .select({ id: tags.id })
          .from(tags)
          .where(and(eq(tags.categoryId, input.categoryId), inArray(tags.id, tagIds)))
      ).map((t) => t.id)
    : [];

  const resourceTypeId = await getResourceTypeId(input.kind);
  const bookmarkId = randomUUID();
  const description = input.description ?? "";
  const imageUrl = input.imageUrl || null;

  const extension =
    input.kind === "article"
      ? db.insert(articles).values({ id: randomUUID(), bookmarkId, url, title: input.title, description, imageUrl })
      : db.insert(appsAndTools).values({ id: randomUUID(), bookmarkId, url, toolName: input.title, description, imageUrl });

  const statements: [BatchItem<"pg">, ...BatchItem<"pg">[]] = [
    db.insert(bookmarks).values({ id: bookmarkId, resourceTypeId, categoryId: input.categoryId }),
    extension,
  ];
  if (validTagIds.length) {
    statements.push(db.insert(bookmarkTags).values(validTagIds.map((tagId) => ({ bookmarkId, tagId }))));
  }

  try {
    await db.batch(statements);
    return { ok: true, bookmarkId };
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, error: "That URL is already saved" };
    console.error("insertLink failed:", error);
    return { ok: false, error: "Failed to save bookmark" };
  }
}
