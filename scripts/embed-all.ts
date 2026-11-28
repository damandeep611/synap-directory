import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { eq, inArray, isNull } from "drizzle-orm";
import * as schema from "../src/db/schema";
import {
  bookmarks,
  bookmarkTags,
  categories,
  kinds,
  tags,
} from "../src/db/schema/content";
import { buildEmbeddingText } from "../src/lib/ai/embedding-text";
import { embed, GeminiError } from "../src/lib/ai/gemini";
import { assertNotLiveDb } from "./lib/guard";

config({ path: ".env" });
assertNotLiveDb();

const BATCH_SIZE = 5;
const PAUSE_MS = 300;
const RETRY_DELAYS_MS = [15_000, 30_000, 60_000];

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function embedWithRetry(text: string): Promise<number[]> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await embed(text, "RETRIEVAL_DOCUMENT");
    } catch (err) {
      if (
        err instanceof GeminiError &&
        err.status === 429 &&
        attempt < RETRY_DELAYS_MS.length
      ) {
        const delay = RETRY_DELAYS_MS[attempt];
        console.warn(
          `Rate limited (429), retrying in ${Math.round(delay / 1000)}s...`
        );
        await sleep(delay);
        continue;
      }
      throw err;
    }
  }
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

async function main() {
  const embedAll = process.argv.includes("--all");
  const sql = neon(process.env.DATABASE_URL!);
  const db = drizzle(sql, { schema });

  const [allCategories, targetBookmarks] = await Promise.all([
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
      .where(embedAll ? undefined : isNull(bookmarks.embedding)),
  ]);

  if (targetBookmarks.length === 0) {
    console.log("All bookmarks already have embeddings.");
    return;
  }

  const targetIds = targetBookmarks.map((b) => b.id);
  const tagRows = await db
    .select({
      bookmarkId: bookmarkTags.bookmarkId,
      tagName: tags.name,
    })
    .from(bookmarkTags)
    .innerJoin(tags, eq(bookmarkTags.tagId, tags.id))
    .where(inArray(bookmarkTags.bookmarkId, targetIds));

  const catById = new Map(allCategories.map((c) => [c.id, c]));
  const tagsByBookmark = new Map<string, string[]>();
  for (const row of tagRows) {
    const list = tagsByBookmark.get(row.bookmarkId) ?? [];
    list.push(row.tagName);
    tagsByBookmark.set(row.bookmarkId, list);
  }

  console.log(
    `Embedding ${targetBookmarks.length} bookmark(s) (mode: ${embedAll ? "all" : "missing"})...`
  );

  let embeddedCount = 0;
  let failedCount = 0;

  for (let i = 0; i < targetBookmarks.length; i += BATCH_SIZE) {
    const batch = targetBookmarks.slice(i, i + BATCH_SIZE);

    await Promise.all(
      batch.map(async (row) => {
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
          const vec = await embedWithRetry(text);
          await db
            .update(bookmarks)
            .set({
              embedding: vec,
              embeddedAt: new Date(),
            })
            .where(eq(bookmarks.id, row.id));
          embeddedCount += 1;
        } catch (err) {
          failedCount += 1;
          console.error(`Failed [${row.title}]:`, err);
        }
      })
    );

    const processed = Math.min(i + BATCH_SIZE, targetBookmarks.length);
    console.log(
      `Progress: ${processed}/${targetBookmarks.length} (ok: ${embeddedCount}, failed: ${failedCount})`
    );

    if (i + BATCH_SIZE < targetBookmarks.length) {
      await sleep(PAUSE_MS);
    }
  }

  console.log(
    `Done. Embedded: ${embeddedCount}, Failed: ${failedCount}, Total targeted: ${targetBookmarks.length}`
  );
  if (failedCount > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("embed-all failed:", err);
  process.exit(1);
});
