"use server";

import { revalidatePath } from "next/cache";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/drizzle";
import { bookmarks } from "@/db/schema/content";
import { requireAdmin } from "@/lib/viewer";

const idSchema = z.string().min(1);
const idsSchema = z.array(z.string().min(1)).min(1);

export async function togglePin(id: string) {
  await requireAdmin();
  const parsed = idSchema.parse(id);

  const [existing] = await db
    .select({ id: bookmarks.id, pinnedAt: bookmarks.pinnedAt })
    .from(bookmarks)
    .where(eq(bookmarks.id, parsed))
    .limit(1);

  if (!existing) {
    throw new Error("Bookmark not found");
  }

  const nextPinnedAt = existing.pinnedAt ? null : new Date();
  await db
    .update(bookmarks)
    .set({ pinnedAt: nextPinnedAt })
    .where(eq(bookmarks.id, parsed));

  revalidatePath("/", "layout");
  return { pinned: Boolean(nextPinnedAt) };
}

export async function moveBookmarks(ids: string[], categoryId: string | null) {
  await requireAdmin();
  const validIds = idsSchema.parse(ids);
  const validCat = categoryId === null ? null : z.string().min(1).parse(categoryId);

  await db
    .update(bookmarks)
    .set({ categoryId: validCat })
    .where(inArray(bookmarks.id, validIds));

  revalidatePath("/", "layout");
}

export async function deleteBookmarks(ids: string[]) {
  await requireAdmin();
  const validIds = idsSchema.parse(ids);

  await db.delete(bookmarks).where(inArray(bookmarks.id, validIds));

  revalidatePath("/", "layout");
}

export async function setVisibility(
  ids: string[],
  visibility: "public" | "pro"
) {
  await requireAdmin();
  const validIds = idsSchema.parse(ids);
  const validVis = z.enum(["public", "pro"]).parse(visibility);

  await db
    .update(bookmarks)
    .set({ visibility: validVis })
    .where(inArray(bookmarks.id, validIds));

  revalidatePath("/", "layout");
}
