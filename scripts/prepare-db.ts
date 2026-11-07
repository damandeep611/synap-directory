/**
 * One-time cleanup BEFORE `bun run db:push`.
 *
 * The new schema adds UNIQUE constraints (exact URL, one extension row per bookmark,
 * one tag link per pair, one tag slug per category). Existing duplicates would make
 * the push fail, so this script removes them first.
 *
 *   bun run db:prepare            -> dry run, only prints what it would do
 *   bun run db:prepare --apply    -> runs everything in ONE transaction
 *
 * Rule for duplicate URLs: keep the OLDEST bookmark, delete the newer copies.
 */
import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";

config({ path: ".env" });

const apply = process.argv.includes("--apply");
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL must be set in .env");
  process.exit(1);
}
const sql = neon(url);

async function report() {
  const dupUrls = await sql`
    with links as (
      select t.url, b.id as bookmark_id, b.created_at from apps_and_tools t join bookmarks b on b.id = t.bookmark_id
      union
      select a.url, b.id, b.created_at from articles a join bookmarks b on b.id = a.bookmark_id
    )
    select url, count(*)::int as copies from links group by url having count(*) > 1 order by copies desc`;

  const dupExt = await sql`
    select 'apps_and_tools' as tbl, bookmark_id, count(*)::int as n from apps_and_tools group by bookmark_id having count(*) > 1
    union all select 'articles', bookmark_id, count(*)::int from articles group by bookmark_id having count(*) > 1
    union all select 'markdown_posts', bookmark_id, count(*)::int from markdown_posts group by bookmark_id having count(*) > 1`;

  const dupTagLinks = await sql`
    select bookmark_id, tag_id, count(*)::int as n from bookmark_tags group by bookmark_id, tag_id having count(*) > 1`;

  const dupTags = await sql`
    select category_id, slug, count(*)::int as n from tags group by category_id, slug having count(*) > 1`;

  const reserved = await sql`
    select name, slug from categories where slug in ('admin','api','prompts','submit','md')`;

  console.log(`\nDuplicate URLs:            ${dupUrls.length}`);
  for (const r of dupUrls.slice(0, 50)) console.log(`  ${r.copies}x  ${r.url}`);
  if (dupUrls.length > 50) console.log(`  … and ${dupUrls.length - 50} more`);
  console.log(`Bookmarks with 2+ extension rows: ${dupExt.length}`);
  console.log(`Duplicate tag links:       ${dupTagLinks.length}`);
  console.log(`Duplicate tag slugs:       ${dupTags.length}`);
  if (reserved.length) {
    console.log(`\n⚠ Categories whose URL is shadowed by a site page (rename them in the dashboard):`);
    for (const r of reserved) console.log(`  ${r.name} -> /${r.slug}`);
  }
  return dupUrls.length + dupExt.length + dupTagLinks.length + dupTags.length;
}

async function main() {
  const problems = await report();

  if (!apply) {
    console.log(problems ? "\nDry run only. Re-run with --apply to fix." : "\nNothing to fix. You can run `bun run db:push`.");
    return;
  }
  if (!problems) {
    console.log("\nNothing to fix.");
    return;
  }

  await sql.transaction([
    // 1. Exact duplicate URLs (across tools + articles): keep the oldest bookmark, delete the rest.
    sql`
      with links as (
        -- UNION (not UNION ALL) so one bookmark with two identical extension rows counts once.
        select t.url, b.id, b.created_at from apps_and_tools t join bookmarks b on b.id = t.bookmark_id
        union
        select a.url, b.id, b.created_at from articles a join bookmarks b on b.id = a.bookmark_id
      ), ranked as (
        select id, row_number() over (partition by url order by created_at asc, id asc) as rn from links
      )
      delete from bookmarks where id in (select id from ranked where rn > 1)`,

    // 2. More than one extension row for the same bookmark: keep one.
    sql`delete from apps_and_tools x using apps_and_tools y where x.bookmark_id = y.bookmark_id and x.id > y.id`,
    sql`delete from articles x using articles y where x.bookmark_id = y.bookmark_id and x.id > y.id`,
    sql`delete from markdown_posts x using markdown_posts y where x.bookmark_id = y.bookmark_id and x.id > y.id`,

    // 3. Duplicate tag slugs in a category: point links at the first tag, drop the rest.
    sql`
      update bookmark_tags bt set tag_id = keep.id
      from tags t
      join lateral (
        select id from tags k where k.category_id = t.category_id and k.slug = t.slug order by k.created_at, k.id limit 1
      ) keep on true
      where bt.tag_id = t.id and t.id <> keep.id`,
    sql`delete from tags x using tags y where x.category_id = y.category_id and x.slug = y.slug and (x.created_at, x.id) > (y.created_at, y.id)`,

    // 4. Duplicate (bookmark, tag) links.
    sql`delete from bookmark_tags a using bookmark_tags b
        where a.bookmark_id = b.bookmark_id and a.tag_id = b.tag_id and a.ctid > b.ctid`,
  ]);

  console.log("\n✅ Cleanup applied. Now run: bun run db:push");
  await report();
}

main().catch((err) => {
  console.error("❌ Failed:", err);
  process.exit(1);
});
