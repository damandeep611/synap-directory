"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { eq, inArray, isNotNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/drizzle";
import { bookmarks, bookmarkTags, categories, kinds, tags } from "@/db/schema/content";
import { reembedBookmarks } from "@/lib/ai/embedding-text";
import { embed } from "@/lib/ai/gemini";
import { uploadImageFromUrl } from "@/lib/cloudinary";
import { fetchUrlMetadata, type FetchedMetadata } from "@/lib/metadata";
import { normaliseTag } from "@/lib/tags";
import { extractDomain } from "@/lib/url-pattern";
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

  after(() => reembedBookmarks(validIds));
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

function normaliseUrlInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export type SuggestedCategoryOption = {
  id: string;
  name: string;
  path: string;
};

export type FetchMetadataResult = {
  duplicate: {
    id: string;
    title: string;
    url: string | null;
    hasContent: boolean;
  } | null;
  metadata: FetchedMetadata;
  suggestedCategories: SuggestedCategoryOption[];
  similarTags: string[];
};

async function getSimilarSuggestions(
  title: string,
  description: string
): Promise<{
  suggestedCategories: SuggestedCategoryOption[];
  similarTags: string[];
}> {
  const queryText = [title.trim(), description.trim()].filter(Boolean).join("\n");
  if (!queryText) {
    return { suggestedCategories: [], similarTags: [] };
  }

  try {
    const vec = await embed(queryText, "RETRIEVAL_QUERY");
    const vecLiteral = `[${vec.join(",")}]`;

    const nearest = await db
      .select({
        id: bookmarks.id,
        categoryId: bookmarks.categoryId,
      })
      .from(bookmarks)
      .where(isNotNull(bookmarks.embedding))
      .orderBy(sql`${bookmarks.embedding} <=> ${vecLiteral}::vector`)
      .limit(8);

    if (nearest.length === 0) {
      return { suggestedCategories: [], similarTags: [] };
    }

    const catCounts = new Map<string, number>();
    for (const row of nearest) {
      if (row.categoryId) {
        catCounts.set(row.categoryId, (catCounts.get(row.categoryId) ?? 0) + 1);
      }
    }

    const topCatIds = Array.from(catCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([id]) => id);

    const nearestIds = nearest.map((r) => r.id);

    const [catRows, tagRows] = await Promise.all([
      topCatIds.length > 0
        ? db
            .select({
              id: categories.id,
              name: categories.name,
              path: categories.path,
            })
            .from(categories)
            .where(inArray(categories.id, topCatIds))
        : Promise.resolve([]),
      db
        .select({
          slug: tags.slug,
        })
        .from(bookmarkTags)
        .innerJoin(tags, eq(bookmarkTags.tagId, tags.id))
        .where(inArray(bookmarkTags.bookmarkId, nearestIds)),
    ]);

    const catById = new Map(catRows.map((c) => [c.id, c]));
    const suggestedCategories = topCatIds
      .map((id) => catById.get(id))
      .filter((c): c is SuggestedCategoryOption => Boolean(c));

    const tagCounts = new Map<string, number>();
    for (const row of tagRows) {
      tagCounts.set(row.slug, (tagCounts.get(row.slug) ?? 0) + 1);
    }

    const similarTags = Array.from(tagCounts.entries())
      .filter(([, count]) => count >= 2)
      .sort((a, b) => b[1] - a[1])
      .map(([slug]) => slug);

    return { suggestedCategories, similarTags };
  } catch (err) {
    console.warn("Similar bookmark suggestions failed:", err);
    return { suggestedCategories: [], similarTags: [] };
  }
}

export async function fetchMetadataAction(
  rawUrl: string,
  ignoreBookmarkId?: string
): Promise<FetchMetadataResult> {
  await requireAdmin();
  const normalized = normaliseUrlInput(rawUrl);
  if (!normalized) {
    return {
      duplicate: null,
      metadata: {
        title: "",
        description: "",
        imageUrl: null,
        suggestedTags: [],
      },
      suggestedCategories: [],
      similarTags: [],
    };
  }

  const noSlash = normalized.replace(/\/+$/, "");
  const withSlash = `${noSlash}/`;

  const [existingRows, metadata] = await Promise.all([
    db
      .select({
        id: bookmarks.id,
        title: bookmarks.title,
        url: bookmarks.url,
        hasContent: kinds.hasContent,
      })
      .from(bookmarks)
      .innerJoin(kinds, eq(bookmarks.kindId, kinds.id))
      .where(
        or(
          eq(bookmarks.url, normalized),
          eq(bookmarks.url, noSlash),
          eq(bookmarks.url, withSlash)
        )
      )
      .limit(1),
    fetchUrlMetadata(normalized),
  ]);

  const match = existingRows[0];
  const duplicate =
    match && match.id !== ignoreBookmarkId
      ? {
          id: match.id,
          title: match.title,
          url: match.url,
          hasContent: match.hasContent,
        }
      : null;

  const { suggestedCategories, similarTags } = await getSimilarSuggestions(
    metadata.title,
    metadata.description
  );

  return { duplicate, metadata, suggestedCategories, similarTags };
}

export type EditableBookmark = {
  id: string;
  title: string;
  url: string | null;
  description: string | null;
  notes: string | null;
  content: string | null;
  imageUrl: string | null;
  kindId: string;
  categoryId: string | null;
  visibility: "public" | "pro";
  tags: string[];
};

export async function getBookmarkForEditAction(
  id: string
): Promise<EditableBookmark | null> {
  await requireAdmin();
  const validId = idSchema.parse(id);

  const [row] = await db
    .select({
      id: bookmarks.id,
      title: bookmarks.title,
      url: bookmarks.url,
      description: bookmarks.description,
      notes: bookmarks.notes,
      content: bookmarks.content,
      imageUrl: bookmarks.imageUrl,
      kindId: bookmarks.kindId,
      categoryId: bookmarks.categoryId,
      visibility: bookmarks.visibility,
    })
    .from(bookmarks)
    .where(eq(bookmarks.id, validId))
    .limit(1);

  if (!row) return null;

  const tagRows = await db
    .select({ slug: tags.slug })
    .from(bookmarkTags)
    .innerJoin(tags, eq(bookmarkTags.tagId, tags.id))
    .where(eq(bookmarkTags.bookmarkId, validId));

  return {
    ...row,
    tags: tagRows.map((t) => t.slug),
  };
}

const saveBookmarkSchema = z.object({
  id: z.string().min(1).optional(),
  title: z.string().trim().min(1, "Title is required"),
  url: z.string().trim().optional().nullable(),
  description: z.string().trim().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
  content: z.string().optional().nullable(),
  imageUrl: z.string().trim().optional().nullable(),
  kindId: z.string().min(1, "Kind is required"),
  categoryId: z.string().min(1).optional().nullable(),
  visibility: z.enum(["public", "pro"]),
  tags: z.array(z.string()).default([]),
});

export type SaveBookmarkInput = z.infer<typeof saveBookmarkSchema>;

export async function saveBookmark(
  input: SaveBookmarkInput
): Promise<{ id: string; title: string }> {
  await requireAdmin();
  const parsed = saveBookmarkSchema.parse(input);

  const [kind] = await db
    .select({ id: kinds.id, hasContent: kinds.hasContent })
    .from(kinds)
    .where(eq(kinds.id, parsed.kindId))
    .limit(1);

  if (!kind) {
    throw new Error("Invalid kind");
  }

  const cleanUrl = parsed.url ? normaliseUrlInput(parsed.url) : null;
  if (!kind.hasContent && !cleanUrl) {
    throw new Error("URL is required for this kind");
  }

  const domain = cleanUrl ? extractDomain(cleanUrl) : null;

  let finalImageUrl = parsed.imageUrl?.trim() || null;
  if (
    finalImageUrl &&
    /^https?:\/\//i.test(finalImageUrl) &&
    !finalImageUrl.includes("res.cloudinary.com")
  ) {
    const uploaded = await uploadImageFromUrl(
      finalImageUrl,
      "devbin/thumbnails"
    );
    if (uploaded) {
      finalImageUrl = uploaded;
    }
  }

  const normalizedSlugs = Array.from(
    new Set(parsed.tags.map(normaliseTag).filter(Boolean))
  );

  let bookmarkId = parsed.id;

  if (bookmarkId) {
    await db
      .update(bookmarks)
      .set({
        title: parsed.title,
        url: cleanUrl,
        domain,
        description: parsed.description || null,
        notes: parsed.notes || null,
        content: parsed.content || null,
        imageUrl: finalImageUrl,
        kindId: parsed.kindId,
        categoryId: parsed.categoryId || null,
        visibility: parsed.visibility,
      })
      .where(eq(bookmarks.id, bookmarkId));

    await db
      .delete(bookmarkTags)
      .where(eq(bookmarkTags.bookmarkId, bookmarkId));
  } else {
    const [inserted] = await db
      .insert(bookmarks)
      .values({
        title: parsed.title,
        url: cleanUrl,
        domain,
        description: parsed.description || null,
        notes: parsed.notes || null,
        content: parsed.content || null,
        imageUrl: finalImageUrl,
        kindId: parsed.kindId,
        categoryId: parsed.categoryId || null,
        visibility: parsed.visibility,
      })
      .returning({ id: bookmarks.id });

    bookmarkId = inserted.id;
  }

  if (normalizedSlugs.length > 0 && bookmarkId) {
    await attachTagsToBookmarks([bookmarkId], normalizedSlugs);
  }

  if (bookmarkId) {
    const idToEmbed = bookmarkId;
    after(() => reembedBookmarks([idToEmbed]));
  }

  revalidatePath("/", "layout");
  return { id: bookmarkId!, title: parsed.title };
}

async function attachTagsToBookmarks(
  bookmarkIds: string[],
  rawNames: string[]
) {
  const normalizedSlugs = Array.from(
    new Set(rawNames.map((t) => normaliseTag(t)).filter(Boolean))
  );
  if (normalizedSlugs.length === 0 || bookmarkIds.length === 0) return;

  await db
    .insert(tags)
    .values(normalizedSlugs.map((slug) => ({ name: slug, slug })))
    .onConflictDoNothing({ target: tags.slug });

  const tagRows = await db
    .select({ id: tags.id })
    .from(tags)
    .where(inArray(tags.slug, normalizedSlugs));

  if (tagRows.length === 0) return;

  const pairs: { bookmarkId: string; tagId: string }[] = [];
  for (const bookmarkId of bookmarkIds) {
    for (const t of tagRows) {
      pairs.push({ bookmarkId, tagId: t.id });
    }
  }

  await db.insert(bookmarkTags).values(pairs).onConflictDoNothing();
}

export async function addTags(ids: string[], names: string[]) {
  await requireAdmin();
  const validIds = idsSchema.parse(ids);
  const validNames = z.array(z.string()).parse(names);

  await attachTagsToBookmarks(validIds, validNames);
  after(() => reembedBookmarks(validIds));
  revalidatePath("/", "layout");
}

export async function setKind(ids: string[], kindId: string) {
  await requireAdmin();
  const validIds = idsSchema.parse(ids);
  const validKindId = idSchema.parse(kindId);

  const [kind] = await db
    .select({ id: kinds.id })
    .from(kinds)
    .where(eq(kinds.id, validKindId))
    .limit(1);

  if (!kind) {
    throw new Error("Invalid kind");
  }

  await db
    .update(bookmarks)
    .set({ kindId: validKindId })
    .where(inArray(bookmarks.id, validIds));

  after(() => reembedBookmarks(validIds));
  revalidatePath("/", "layout");
}
