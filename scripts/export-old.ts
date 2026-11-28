// Phase 0 backup: exports every bookmark from the OLD prototype schema to migration/export.json.
// Read-only (SELECT only). Safe to re-run; it overwrites the export file.
// Run: bun scripts/export-old.ts
import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { writeFileSync, mkdirSync } from "node:fs";

config({ path: ".env" });

const url = process.env.OLD_EXPORT_DATABASE_URL || process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
const sql = neon(url);

async function main() {
  const sections = await sql`select id, title, slug, sort_order from sidebar_sections order by sort_order, created_at`;
  const categories = await sql`
    select c.id, c.name, c.slug, c.icon_name, s.title as section
    from categories c left join sidebar_sections s on s.id = c.section_id
    order by s.sort_order nulls last, c.name`;
  const bookmarks = await sql`
    select b.id, rt.name as type, c.name as old_category, b.created_at,
      coalesce(a.tool_name, ar.title, m.title) as title,
      coalesce(a.url, ar.url) as url,
      coalesce(a.description, ar.description, m.description) as description,
      coalesce(a.image_url, ar.image_url) as image_url,
      m.content as content,
      coalesce((select json_agg(t.name order by t.name) from bookmark_tags bt join tags t on t.id = bt.tag_id where bt.bookmark_id = b.id), '[]') as tags
    from bookmarks b
    join resource_types rt on rt.id = b.resource_type_id
    left join categories c on c.id = b.category_id
    left join apps_and_tools a on a.bookmark_id = b.id
    left join articles ar on ar.bookmark_id = b.id
    left join markdown_posts m on m.bookmark_id = b.id
    where b.deleted_at is null
    order by b.created_at`;

  const out = {
    exportedAt: new Date().toISOString(),
    source: "synap-directory prototype (old schema)",
    counts: { sections: sections.length, categories: categories.length, bookmarks: bookmarks.length },
    sections,
    categories,
    bookmarks: bookmarks.map((b) => ({
      id: b.id,
      type: b.type,
      oldCategory: b.old_category,
      title: (b.title ?? "").trim(),
      url: b.url,
      description: b.description,
      imageUrl: b.image_url,
      content: b.content,
      createdAt: b.created_at,
      tags: b.tags,
    })),
  };

  mkdirSync("migration", { recursive: true });
  writeFileSync("migration/export.json", JSON.stringify(out, null, 2) + "\n");
  console.log(`Exported ${out.counts.bookmarks} bookmarks, ${out.counts.categories} categories, ${out.counts.sections} sections to migration/export.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
