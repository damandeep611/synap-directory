import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "../src/db/schema";
import {
  bookmarks,
  categories,
  kinds,
  tags,
} from "../src/db/schema/content";

config({ path: ".env" });

async function verifyImport() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set");
  }

  const sql = neon(process.env.DATABASE_URL);
  const db = drizzle(sql, { schema });

  const allBookmarks = await db.select().from(bookmarks);
  const allKinds = await db.select().from(kinds);
  const allCategories = await db.select().from(categories);
  const allTags = await db.select().from(tags);

  const kindById = new Map(allKinds.map((k) => [k.id, k]));
  const catById = new Map(allCategories.map((c) => [c.id, c]));

  const errors: string[] = [];

  if (allBookmarks.length !== 151) {
    errors.push(`Expected 151 bookmarks, found ${allBookmarks.length}`);
  }

  const counts = {
    design: 0,
    development: 0,
    ai: 0,
    learn: 0,
    prompts: 0,
    uncategorized: 0,
  };

  for (const b of allBookmarks) {
    const kind = kindById.get(b.kindId);
    if (!kind) {
      errors.push(`Bookmark ${b.id} (${b.title}) has missing kind ${b.kindId}`);
      continue;
    }

    if (kind.hasContent && (!b.content || b.content.trim() === "")) {
      errors.push(`Prompt bookmark ${b.id} (${b.title}) is missing content`);
    }

    if (b.categoryId) {
      const cat = catById.get(b.categoryId);
      if (!cat) {
        errors.push(`Bookmark ${b.id} has missing category ${b.categoryId}`);
        continue;
      }

      const expectedScope = kind.hasContent ? "prompts" : "library";
      if (cat.scope !== expectedScope) {
        errors.push(
          `Bookmark ${b.id} (${b.title}) has kind ${kind.slug} (scope ${expectedScope}) but category ${cat.path} has scope ${cat.scope}`
        );
      }

      if (cat.scope === "prompts") {
        counts.prompts++;
      } else {
        const top = cat.path.split("/")[0];
        if (top === "design") counts.design++;
        else if (top === "development") counts.development++;
        else if (top === "ai") counts.ai++;
        else if (top === "learn") counts.learn++;
        else errors.push(`Unexpected top-level category: ${top}`);
      }
    } else {
      counts.uncategorized++;
    }
  }

  const expectedCounts = {
    design: 85,
    development: 10,
    ai: 14,
    learn: 38,
    prompts: 4,
  };

  for (const [key, expected] of Object.entries(expectedCounts)) {
    const actual = counts[key as keyof typeof expectedCounts];
    if (actual !== expected) {
      errors.push(`Expected ${key}=${expected}, got ${actual}`);
    }
  }

  if (allTags.length !== 21) {
    errors.push(`Expected 21 tags, found ${allTags.length}`);
  }

  console.log("Verify import summary:");
  console.log(`  Bookmarks: ${allBookmarks.length}`);
  console.log(`  Tags: ${allTags.length}`);
  console.log(`  Counts:`, counts);

  if (errors.length > 0) {
    console.error("Verification FAILED:");
    for (const err of errors) {
      console.error("  -", err);
    }
    process.exit(1);
  }

  console.log("Verification PASSED!");
}

verifyImport().catch((err) => {
  console.error("Verify script error:", err);
  process.exit(1);
});
