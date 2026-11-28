import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { eq, and } from "drizzle-orm";
import * as schema from "../src/db/schema";
import { kinds, categories } from "../src/db/schema/content";
import { assertNotLiveDb } from "./lib/guard";

config({ path: ".env" });
assertNotLiveDb();

type TaxonomyKind = {
  slug: string;
  name: string;
  icon: string;
  hasContent: boolean;
  urlPattern: string | null;
};

type TaxonomyCategory = {
  slug: string;
  name: string;
  scope?: "library" | "prompts";
  icon?: string;
  color?: string;
  description?: string;
  children?: TaxonomyCategory[];
};

type TaxonomyFile = {
  kinds: TaxonomyKind[];
  categories: TaxonomyCategory[];
};

async function seedTaxonomy() {
  const sql = neon(process.env.DATABASE_URL!);
  const db = drizzle(sql, { schema });

  const raw = readFileSync(join(process.cwd(), "migration/taxonomy.json"), "utf8");
  const taxonomy: TaxonomyFile = JSON.parse(raw);

  console.log(`Seeding ${taxonomy.kinds.length} kinds...`);
  for (let i = 0; i < taxonomy.kinds.length; i++) {
    const k = taxonomy.kinds[i];
    await db
      .insert(kinds)
      .values({
        name: k.name,
        slug: k.slug,
        icon: k.icon,
        hasContent: k.hasContent,
        urlPattern: k.urlPattern,
        sortOrder: i,
      })
      .onConflictDoUpdate({
        target: kinds.slug,
        set: {
          name: k.name,
          icon: k.icon,
          hasContent: k.hasContent,
          urlPattern: k.urlPattern,
          sortOrder: i,
        },
      });
  }

  let categoryCount = 0;

  async function upsertCategoryNode(
    node: TaxonomyCategory,
    parentId: string | null,
    parentPath: string | null,
    inheritedScope: "library" | "prompts",
    sortOrder: number
  ) {
    const scope = node.scope ?? inheritedScope;
    const path = parentPath ? `${parentPath}/${node.slug}` : node.slug;
    const isTopLevel = parentId === null;
    const icon = isTopLevel ? (node.icon ?? null) : null;
    const color = isTopLevel ? (node.color ?? null) : null;
    const description = node.description ?? null;

    const [row] = await db
      .insert(categories)
      .values({
        parentId,
        scope,
        name: node.name,
        slug: node.slug,
        path,
        description,
        icon,
        color,
        sortOrder,
      })
      .onConflictDoUpdate({
        target: [categories.scope, categories.path],
        set: {
          parentId,
          name: node.name,
          slug: node.slug,
          description,
          icon,
          color,
          sortOrder,
        },
      })
      .returning({ id: categories.id });

    categoryCount++;

    if (node.children && node.children.length > 0) {
      for (let i = 0; i < node.children.length; i++) {
        await upsertCategoryNode(node.children[i], row.id, path, scope, i);
      }
    }
  }

  console.log("Seeding categories...");
  for (let i = 0; i < taxonomy.categories.length; i++) {
    const top = taxonomy.categories[i];
    await upsertCategoryNode(top, null, null, top.scope ?? "library", i);
  }

  // Verify count
  const totalCats = await db.select({ id: categories.id }).from(categories);
  const totalKinds = await db.select({ id: kinds.id }).from(kinds);
  console.log(
    `Taxonomy seeded: ${totalKinds.length} kinds, ${categoryCount} processed (${totalCats.length} total categories in DB).`
  );
  // Keep unused import check clean
  void eq;
  void and;
}

seedTaxonomy().catch((err) => {
  console.error("Failed to seed taxonomy:", err);
  process.exit(1);
});
