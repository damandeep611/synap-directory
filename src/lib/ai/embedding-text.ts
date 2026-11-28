import { eq, inArray } from "drizzle-orm";
import { db } from "@/db/drizzle";
import {
  bookmarks,
  bookmarkTags,
  categories,
  kinds,
  tags,
} from "@/db/schema/content";
import { embed } from "./gemini";

export type EmbeddingTextInput = {
  title: string;
  description?: string | null;
  notes?: string | null;
  categoryBreadcrumb?: string | null;
  kindName?: string | null;
  tags?: string[];
  hasContent?: boolean;
  content?: string | null;
};

export function buildEmbeddingText(input: EmbeddingTextInput): string {
  const lines: string[] = [];

  const title = input.title.trim();
  if (title) lines.push(title);

  const description = input.description?.trim();
  if (description) lines.push(description);

  const notes = input.notes?.trim();
  if (notes) lines.push(`Notes: ${notes}`);

  const category = input.categoryBreadcrumb?.trim();
  if (category) lines.push(`Category: ${category}`);

  const kind = input.kindName?.trim();
  if (kind) lines.push(`Kind: ${kind}`);

  if (input.tags && input.tags.length > 0) {
    const cleanTags = input.tags.map((t) => t.trim()).filter(Boolean);
    if (cleanTags.length > 0) {
      lines.push(`Tags: ${cleanTags.join(", ")}`);
    }
  }

  if (input.hasContent && input.content) {
    const snippet = input.content.trim().slice(0, 1000);
    if (snippet) {
      lines.push(snippet);
    }
  }

  return lines.join("\n");
}

function buildCategoryBreadcrumb(
  categoryId: string | null,
  catById: Map<string, { id: string; parentId: string | null; name: string }>
): string | null {
  if (!categoryId) return null;
  const names: string[] = [];
  let cur = catById.get(categoryId);
  const visited = new Set<string>();
  while (cur && !visited.has(cur.id)) {
    visited.add(cur.id);
    names.unshift(cur.name);
    cur = cur.parentId ? catById.get(cur.parentId) : undefined;
  }
  return names.length > 0 ? names.join(" / ") : null;
}

export async function reembedBookmarks(bookmarkIds: string[]): Promise<void> {
  const uniqueIds = Array.from(new Set(bookmarkIds.filter(Boolean)));
  if (uniqueIds.length === 0) return;

  const [allCategories, rows, tagRows] = await Promise.all([
    db
      .select({
        id: categories.id,
        parentId: categories.parentId,
        name: categories.name,
      })
      .from(categories),
    db
      .select({
        id: bookmarks.id,
        title: bookmarks.title,
        description: bookmarks.description,
        notes: bookmarks.notes,
        content: bookmarks.content,
        categoryId: bookmarks.categoryId,
        kindName: kinds.name,
        hasContent: kinds.hasContent,
      })
      .from(bookmarks)
      .innerJoin(kinds, eq(bookmarks.kindId, kinds.id))
      .where(inArray(bookmarks.id, uniqueIds)),
    db
      .select({
        bookmarkId: bookmarkTags.bookmarkId,
        tagName: tags.name,
      })
      .from(bookmarkTags)
      .innerJoin(tags, eq(bookmarkTags.tagId, tags.id))
      .where(inArray(bookmarkTags.bookmarkId, uniqueIds)),
  ]);

  const catById = new Map(allCategories.map((c) => [c.id, c]));
  const tagsByBookmark = new Map<string, string[]>();
  for (const row of tagRows) {
    const list = tagsByBookmark.get(row.bookmarkId) ?? [];
    list.push(row.tagName);
    tagsByBookmark.set(row.bookmarkId, list);
  }

  for (const row of rows) {
    try {
      const text = buildEmbeddingText({
        title: row.title,
        description: row.description,
        notes: row.notes,
        categoryBreadcrumb: buildCategoryBreadcrumb(row.categoryId, catById),
        kindName: row.kindName,
        tags: tagsByBookmark.get(row.id) ?? [],
        hasContent: row.hasContent,
        content: row.content,
      });
      if (!text) continue;

      const vector = await embed(text, "RETRIEVAL_DOCUMENT");
      await db
        .update(bookmarks)
        .set({
          embedding: vector,
          embeddedAt: new Date(),
        })
        .where(eq(bookmarks.id, row.id));
    } catch (err) {
      console.error(`Failed to re-embed bookmark ${row.id}:`, err);
    }
  }
}
