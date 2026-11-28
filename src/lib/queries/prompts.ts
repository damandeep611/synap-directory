import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { bookmarks, categories, kinds } from "@/db/schema/content";
import type { Viewer } from "@/lib/viewer";

export type PromptGroup = {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  color: string | null;
};

export type PromptItem = {
  id: string;
  title: string;
  description: string | null;
  content: string;
  notes: string | null;
  domain: string | null;
  categoryId: string | null;
  groupName: string;
  groupIcon: string | null;
  groupColor: string | null;
  copyCount: number;
  visibility: "public" | "pro";
  createdAt: string;
};

export async function listPromptGroups(): Promise<PromptGroup[]> {
  return db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      icon: categories.icon,
      color: categories.color,
    })
    .from(categories)
    .where(and(eq(categories.scope, "prompts"), isNull(categories.parentId)))
    .orderBy(asc(categories.sortOrder), asc(categories.name));
}

export async function listPrompts(viewer: Viewer): Promise<PromptItem[]> {
  const vis = viewer.canSeePro
    ? undefined
    : eq(bookmarks.visibility, "public");

  const rows = await db
    .select({
      id: bookmarks.id,
      title: bookmarks.title,
      description: bookmarks.description,
      content: bookmarks.content,
      notes: bookmarks.notes,
      domain: bookmarks.domain,
      categoryId: bookmarks.categoryId,
      groupName: categories.name,
      groupIcon: categories.icon,
      groupColor: categories.color,
      copyCount: bookmarks.copyCount,
      visibility: bookmarks.visibility,
      createdAt: bookmarks.createdAt,
    })
    .from(bookmarks)
    .innerJoin(kinds, eq(bookmarks.kindId, kinds.id))
    .leftJoin(categories, eq(bookmarks.categoryId, categories.id))
    .where(and(eq(kinds.hasContent, true), vis))
    .orderBy(desc(bookmarks.copyCount), desc(bookmarks.createdAt));

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    content: r.content ?? "",
    notes: r.notes,
    domain: r.domain,
    categoryId: r.categoryId,
    groupName: r.groupName ?? "General",
    groupIcon: r.groupIcon,
    groupColor: r.groupColor,
    copyCount: r.copyCount,
    visibility: r.visibility,
    createdAt: r.createdAt.toISOString(),
  }));
}
