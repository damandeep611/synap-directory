import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { eq } from "drizzle-orm";
import * as schema from "../src/db/schema";
import {
  kinds,
  categories,
  tags,
  bookmarks,
  bookmarkTags,
} from "../src/db/schema/content";
import { assertNotLiveDb } from "./lib/guard";

config({ path: ".env" });
assertNotLiveDb();

type ExportBookmark = {
  id: string;
  type: string;
  oldCategory: string | null;
  title: string;
  url: string | null;
  description: string | null;
  imageUrl: string | null;
  content: string | null;
  createdAt: string;
  tags: string[];
};

type ExportFile = {
  bookmarks: ExportBookmark[];
};

type BookmarkMapEntry = {
  oldId: string;
  title: string;
  url: string | null;
  oldCategory: string | null;
  newCategory: string | null;
  kind: string;
  tags: string[];
  visibility: "public" | "pro";
  duplicateOf: string | null;
  skip: boolean;
};

function extractDomain(rawUrl: string | null): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

async function importBookmarks() {
  const sql = neon(process.env.DATABASE_URL!);
  const db = drizzle(sql, { schema });

  const exportRaw = readFileSync(
    join(process.cwd(), "migration/export.json"),
    "utf8"
  );
  const exportData: ExportFile = JSON.parse(exportRaw);
  const exportById = new Map<string, ExportBookmark>();
  for (const b of exportData.bookmarks) {
    exportById.set(b.id, b);
  }

  const mapRaw = readFileSync(
    join(process.cwd(), "migration/bookmark-map.json"),
    "utf8"
  );
  const mapEntries: BookmarkMapEntry[] = JSON.parse(mapRaw);

  const allKinds = await db.select().from(kinds);
  const kindBySlug = new Map(allKinds.map((k) => [k.slug, k]));

  const allCategories = await db.select().from(categories);
  const categoryByScopePath = new Map(
    allCategories.map((c) => [`${c.scope}:${c.path}`, c])
  );

  const existingBookmarks = await db
    .select({ legacyId: bookmarks.legacyId })
    .from(bookmarks);
  const existingLegacyIds = new Set(
    existingBookmarks.map((b) => b.legacyId).filter(Boolean)
  );

  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  for (const entry of mapEntries) {
    if (entry.skip === true || entry.duplicateOf !== null) {
      skipped++;
      continue;
    }

    const exportRow = exportById.get(entry.oldId);
    if (!exportRow) {
      throw new Error(`Missing export row for oldId=${entry.oldId}`);
    }

    const kindRow = kindBySlug.get(entry.kind);
    if (!kindRow) {
      throw new Error(`Missing kind for slug=${entry.kind} (oldId=${entry.oldId})`);
    }

    let categoryId: string | null = null;
    if (entry.newCategory !== null) {
      const scope = entry.newCategory.startsWith("prompts-")
        ? "prompts"
        : "library";
      const catRow = categoryByScopePath.get(`${scope}:${entry.newCategory}`);
      if (!catRow) {
        throw new Error(
          `Missing category for ${scope}:${entry.newCategory} (oldId=${entry.oldId})`
        );
      }
      categoryId = catRow.id;
    }

    const cleanUrl =
      kindRow.hasContent || !exportRow.url || exportRow.url.trim() === ""
        ? null
        : exportRow.url.trim();
    const domain = extractDomain(cleanUrl);
    const createdAt = new Date(exportRow.createdAt);

    const wasExisting = existingLegacyIds.has(entry.oldId);

    const [saved] = await db
      .insert(bookmarks)
      .values({
        legacyId: entry.oldId,
        kindId: kindRow.id,
        categoryId,
        title: entry.title.trim(),
        url: cleanUrl,
        domain,
        description: exportRow.description ?? null,
        notes: null,
        content: exportRow.content ?? null,
        imageUrl: exportRow.imageUrl ?? null,
        visibility: entry.visibility,
        createdAt,
      })
      .onConflictDoUpdate({
        target: bookmarks.legacyId,
        set: {
          kindId: kindRow.id,
          categoryId,
          title: entry.title.trim(),
          url: cleanUrl,
          domain,
          description: exportRow.description ?? null,
          content: exportRow.content ?? null,
          imageUrl: exportRow.imageUrl ?? null,
          visibility: entry.visibility,
        },
      })
      .returning({ id: bookmarks.id });

    if (wasExisting) {
      updated++;
    } else {
      inserted++;
      existingLegacyIds.add(entry.oldId);
    }

    for (const tagName of entry.tags) {
      const slug = tagName.trim().toLowerCase();
      if (!slug) continue;
      const [tagRow] = await db
        .insert(tags)
        .values({ name: slug, slug })
        .onConflictDoUpdate({
          target: tags.slug,
          set: { name: slug },
        })
        .returning({ id: tags.id });

      await db
        .insert(bookmarkTags)
        .values({ bookmarkId: saved.id, tagId: tagRow.id })
        .onConflictDoNothing();
    }
  }

  // Summary counts
  const allImported = await db
    .select({
      id: bookmarks.id,
      categoryId: bookmarks.categoryId,
    })
    .from(bookmarks);
  const catById = new Map(allCategories.map((c) => [c.id, c]));
  const topLevelCounts = new Map<string, number>();

  for (const b of allImported) {
    if (!b.categoryId) {
      topLevelCounts.set("(none)", (topLevelCounts.get("(none)") ?? 0) + 1);
      continue;
    }
    const cat = catById.get(b.categoryId);
    if (!cat) continue;
    const topKey =
      cat.scope === "prompts" ? "prompts" : cat.path.split("/")[0];
    topLevelCounts.set(topKey, (topLevelCounts.get(topKey) ?? 0) + 1);
  }

  const allTags = await db.select({ id: tags.id }).from(tags);

  console.log(
    `Import complete: inserted=${inserted}, updated=${updated}, skipped=${skipped}, total_in_db=${allImported.length}, total_tags=${allTags.length}`
  );
  console.log("Top-level category counts:");
  for (const [k, v] of [...topLevelCounts.entries()].sort()) {
    console.log(`  ${k}: ${v}`);
  }
  void eq;
}

importBookmarks().catch((err) => {
  console.error("Failed to import bookmarks:", err);
  process.exit(1);
});
