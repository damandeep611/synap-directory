"use server";

import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/drizzle";
import { bookmarks, categories, sidebarSections } from "@/db/schema/content";
import { getAdminSession, UNAUTHORIZED } from "@/server/guard";
import { revalidateSite } from "@/server/revalidate";
import { isUniqueViolation } from "@/server/bookmark-helpers";
import { isReservedSlug, slugify } from "@/lib/slug";
import { isCloudinaryUrl } from "@/lib/url";
import { CATEGORY_ICON_NAMES } from "@/lib/icons";
import type { ActionResult } from "@/lib/types";

const idSchema = z.string().min(1).max(64);

// ---------- Sections ----------

const createSectionSchema = z.object({
  title: z.string().trim().min(1).max(60),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
});

export async function createSidebarSection(input: z.input<typeof createSectionSchema>): Promise<ActionResult> {
  if (!(await getAdminSession())) return UNAUTHORIZED;
  const parsed = createSectionSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };

  const slug = slugify(parsed.data.title);
  if (!slug) return { success: false, error: "Title needs letters or numbers" };

  try {
    await db.insert(sidebarSections).values({ id: randomUUID(), title: parsed.data.title, slug, sortOrder: parsed.data.sortOrder });
  } catch (error) {
    if (isUniqueViolation(error)) return { success: false, error: "A section with that name already exists" };
    console.error("createSidebarSection failed:", error);
    return { success: false, error: "Failed to create section" };
  }
  revalidateSite();
  return { success: true, data: null };
}

// ---------- Categories ----------

const createCategorySchema = z.object({
  name: z.string().trim().min(1).max(60),
  sectionId: idSchema,
  iconUrl: z
    .string()
    .optional()
    .refine((v) => !v || isCloudinaryUrl(v), "Icon must be uploaded to Cloudinary"),
  iconName: z
    .string()
    .optional()
    .refine((v) => !v || CATEGORY_ICON_NAMES.includes(v), "Unknown icon"),
});

export async function createCategory(input: z.infer<typeof createCategorySchema>): Promise<ActionResult> {
  if (!(await getAdminSession())) return UNAUTHORIZED;
  const parsed = createCategorySchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };

  const { name, sectionId, iconUrl, iconName } = parsed.data;
  const slug = slugify(name);
  if (!slug) return { success: false, error: "Name needs letters or numbers" };
  if (isReservedSlug(slug)) return { success: false, error: `"${name}" clashes with a site page. Pick another name.` };

  try {
    await db.insert(categories).values({
      id: randomUUID(),
      name,
      slug,
      sectionId,
      iconUrl: iconUrl || null,
      iconName: iconUrl ? null : iconName || null,
    });
  } catch (error) {
    if (isUniqueViolation(error)) return { success: false, error: "A category with that name already exists" };
    console.error("createCategory failed:", error);
    return { success: false, error: "Failed to create category" };
  }
  revalidateSite();
  return { success: true, data: null };
}

// ---------- Deleting non-empty structure ----------

/**
 * "unsort" -> bookmarks stay live but lose their category (shown under Unsorted in the dashboard)
 * "trash"  -> bookmarks go to the recycle bin (restorable; they come back as Unsorted)
 */
const deleteModeSchema = z.enum(["unsort", "trash"]);
export type DeleteMode = z.infer<typeof deleteModeSchema>;

async function detachBookmarks(categoryIds: string[], mode: DeleteMode) {
  if (categoryIds.length === 0) return [] as const;
  return [
    db
      .update(bookmarks)
      .set(mode === "trash" ? { categoryId: null, deletedAt: new Date() } : { categoryId: null })
      .where(inArray(bookmarks.categoryId, categoryIds)),
  ] as const;
}

export async function deleteCategory(id: string, mode: DeleteMode): Promise<ActionResult> {
  if (!(await getAdminSession())) return UNAUTHORIZED;
  const parsedId = idSchema.safeParse(id);
  const parsedMode = deleteModeSchema.safeParse(mode);
  if (!parsedId.success || !parsedMode.success) return { success: false, error: "Invalid input" };

  try {
    // One transaction: move/trash the bookmarks, then remove the category (its tags cascade).
    await db.batch([
      ...(await detachBookmarks([parsedId.data], parsedMode.data)),
      db.delete(categories).where(eq(categories.id, parsedId.data)),
    ]);
  } catch (error) {
    console.error("deleteCategory failed:", error);
    return { success: false, error: "Failed to delete category" };
  }
  revalidateSite();
  return { success: true, data: null };
}

export async function deleteSidebarSection(id: string, mode: DeleteMode): Promise<ActionResult> {
  if (!(await getAdminSession())) return UNAUTHORIZED;
  const parsedId = idSchema.safeParse(id);
  const parsedMode = deleteModeSchema.safeParse(mode);
  if (!parsedId.success || !parsedMode.success) return { success: false, error: "Invalid input" };

  const sectionCategories = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.sectionId, parsedId.data));

  try {
    await db.batch([
      ...(await detachBookmarks(sectionCategories.map((c) => c.id), parsedMode.data)),
      db.delete(sidebarSections).where(eq(sidebarSections.id, parsedId.data)),
    ]);
  } catch (error) {
    console.error("deleteSidebarSection failed:", error);
    return { success: false, error: "Failed to delete section" };
  }
  revalidateSite();
  return { success: true, data: null };
}
