"use server";

import { randomUUID } from "node:crypto";
import { and, eq, isNotNull } from "drizzle-orm";
import { z } from "zod";
import * as cheerio from "cheerio";
import { db } from "@/db/drizzle";
import { bookmarkTags, bookmarks, tags } from "@/db/schema/content";
import { getAdminSession, UNAUTHORIZED } from "@/server/guard";
import { cloudinary } from "@/server/cloudinary";
import { fetchPublicHtml } from "@/server/safe-fetch";
import { revalidateSite } from "@/server/revalidate";
import { insertLink } from "@/server/links";
import { findExistingLink, isUniqueViolation, type ExistingLink } from "@/server/bookmark-helpers";
import { slugify } from "@/lib/slug";
import { httpUrlSchema, isCloudinaryUrl, isHttpUrl } from "@/lib/url";
import type { ActionResult, TagDTO } from "@/lib/types";

const idSchema = z.string().min(1).max(64);

// ---------- Tags ----------

export async function getTags(categoryId: string): Promise<ActionResult<TagDTO[]>> {
  if (!(await getAdminSession())) return UNAUTHORIZED;
  const id = idSchema.safeParse(categoryId);
  if (!id.success) return { success: false, error: "Invalid category" };

  const rows = await db
    .select({ id: tags.id, name: tags.name, slug: tags.slug })
    .from(tags)
    .where(eq(tags.categoryId, id.data))
    .orderBy(tags.name);
  return { success: true, data: rows };
}

const createTagSchema = z.object({
  name: z.string().trim().min(1).max(40),
  categoryId: idSchema,
});

export async function createTag(input: z.infer<typeof createTagSchema>): Promise<ActionResult<TagDTO>> {
  if (!(await getAdminSession())) return UNAUTHORIZED;
  const parsed = createTagSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };

  const { name, categoryId } = parsed.data;
  const slug = slugify(name);
  if (!slug) return { success: false, error: "Tag name needs letters or numbers" };

  try {
    const id = randomUUID();
    await db.insert(tags).values({ id, categoryId, name, slug });
    return { success: true, data: { id, name, slug } };
  } catch (error) {
    if (isUniqueViolation(error)) return { success: false, error: "Tag already exists in this category" };
    console.error("createTag failed:", error);
    return { success: false, error: "Failed to create tag" };
  }
}

// ---------- Metadata scraping ----------

const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
};

export interface UrlMetadata {
  title: string;
  description: string;
  imageUrl: string;
  duplicate: ExistingLink | null;
}

export async function fetchUrlMetadata(input: { url: string }): Promise<ActionResult<UrlMetadata>> {
  if (!(await getAdminSession())) return UNAUTHORIZED;
  const parsed = httpUrlSchema.safeParse(input.url);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };
  const url = parsed.data;

  // Duplicate warning first: no point scraping a link we already have.
  const duplicate = await findExistingLink(url);
  if (duplicate) {
    return { success: true, data: { title: duplicate.title, description: "", imageUrl: "", duplicate } };
  }

  try {
    const { html, finalUrl } = await fetchPublicHtml(url, BROWSER_HEADERS);
    const $ = cheerio.load(html);

    const title = ($('meta[property="og:title"]').attr("content") || $("title").first().text() || "Untitled")
      .trim()
      .slice(0, 200);
    const description = (
      $('meta[property="og:description"]').attr("content") ||
      $('meta[name="description"]').attr("content") ||
      ""
    )
      .trim()
      .slice(0, 1000);

    let rawImage =
      $('meta[property="og:image"]').attr("content") ||
      $('meta[name="twitter:image"]').attr("content") ||
      $('link[rel="icon"]').attr("href");

    let imageUrl = "";
    if (rawImage) {
      try {
        rawImage = new URL(rawImage, finalUrl).toString();
      } catch {
        rawImage = undefined;
      }
      if (rawImage && isHttpUrl(rawImage)) {
        try {
          const upload = await cloudinary.uploader.upload(rawImage, {
            folder: "synap_directory",
            resource_type: "image",
            timeout: 15000,
          });
          imageUrl = upload.secure_url;
        } catch (uploadError) {
          console.error("Cloudinary upload failed:", uploadError);
        }
      }
    }

    return { success: true, data: { title, description, imageUrl, duplicate: null } };
  } catch (error) {
    console.error("fetchUrlMetadata failed:", error);
    return { success: false, error: "Couldn't read that page. Enter the details manually." };
  }
}

// ---------- Save ----------

const saveBookmarkSchema = z.object({
  url: httpUrlSchema,
  kind: z.enum(["tool", "article"]),
  categoryId: idSchema,
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().max(1000).optional().default(""),
  imageUrl: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined))
    .refine((v) => v === undefined || isCloudinaryUrl(v), "Image must be uploaded to Cloudinary"),
  tagIds: z.array(idSchema).max(20).optional().default([]),
});

export async function saveBookmark(input: z.input<typeof saveBookmarkSchema>): Promise<ActionResult> {
  if (!(await getAdminSession())) return UNAUTHORIZED;
  const parsed = saveBookmarkSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };
  const result = await insertLink(parsed.data);
  if (!result.ok) return { success: false, error: result.error };

  revalidateSite();
  return { success: true, data: null };
}

// ---------- Organise ----------

const moveSchema = z.object({ bookmarkId: idSchema, categoryId: idSchema.nullable() });

/** Move a bookmark to another category (or to Unsorted with null). Tags from the old category are dropped. */
export async function moveBookmark(input: z.infer<typeof moveSchema>): Promise<ActionResult> {
  if (!(await getAdminSession())) return UNAUTHORIZED;
  const parsed = moveSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Invalid input" };
  const { bookmarkId, categoryId } = parsed.data;

  try {
    await db.batch([
      db.delete(bookmarkTags).where(eq(bookmarkTags.bookmarkId, bookmarkId)),
      db.update(bookmarks).set({ categoryId }).where(eq(bookmarks.id, bookmarkId)),
    ]);
  } catch (error) {
    console.error("moveBookmark failed:", error);
    return { success: false, error: "Failed to move bookmark" };
  }
  revalidateSite();
  return { success: true, data: null };
}

// ---------- Recycle bin ----------

export async function trashBookmark(bookmarkId: string): Promise<ActionResult> {
  if (!(await getAdminSession())) return UNAUTHORIZED;
  const id = idSchema.safeParse(bookmarkId);
  if (!id.success) return { success: false, error: "Invalid bookmark" };

  const updated = await db
    .update(bookmarks)
    .set({ deletedAt: new Date() })
    .where(eq(bookmarks.id, id.data))
    .returning({ id: bookmarks.id });
  if (updated.length === 0) return { success: false, error: "Bookmark not found" };

  revalidateSite();
  return { success: true, data: null };
}

export async function restoreBookmark(bookmarkId: string): Promise<ActionResult> {
  if (!(await getAdminSession())) return UNAUTHORIZED;
  const id = idSchema.safeParse(bookmarkId);
  if (!id.success) return { success: false, error: "Invalid bookmark" };

  const updated = await db
    .update(bookmarks)
    .set({ deletedAt: null })
    .where(eq(bookmarks.id, id.data))
    .returning({ id: bookmarks.id });
  if (updated.length === 0) return { success: false, error: "Bookmark not found" };

  revalidateSite();
  return { success: true, data: null };
}

/** Permanently delete one item that is already in the recycle bin. */
export async function deleteBookmarkForever(bookmarkId: string): Promise<ActionResult> {
  if (!(await getAdminSession())) return UNAUTHORIZED;
  const id = idSchema.safeParse(bookmarkId);
  if (!id.success) return { success: false, error: "Invalid bookmark" };

  const deleted = await db
    .delete(bookmarks)
    .where(and(eq(bookmarks.id, id.data), isNotNull(bookmarks.deletedAt)))
    .returning({ id: bookmarks.id });
  if (deleted.length === 0) return { success: false, error: "Only items in the recycle bin can be deleted forever" };

  revalidateSite();
  return { success: true, data: null };
}

export async function emptyRecycleBin(): Promise<ActionResult<number>> {
  if (!(await getAdminSession())) return UNAUTHORIZED;
  const deleted = await db.delete(bookmarks).where(isNotNull(bookmarks.deletedAt)).returning({ id: bookmarks.id });
  revalidateSite();
  return { success: true, data: deleted.length };
}
