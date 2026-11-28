# Appendix

> Reference code and rules used by specific phases. Read only the section your phase points to.

## Appendix A — `src/db/schema/content.ts`

```ts
import { relations, sql, type SQL } from "drizzle-orm";
import {
  pgTable, pgEnum, text, timestamp, integer, boolean, vector, index, uniqueIndex,
  primaryKey, customType, type AnyPgColumn,
} from "drizzle-orm/pg-core";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).defaultNow().notNull().$onUpdate(() => new Date());

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });

export const categoryScope = pgEnum("category_scope", ["library", "prompts"]);
export const visibility = pgEnum("visibility", ["public", "pro"]);
export const suggestionStatus = pgEnum("suggestion_status", ["pending", "approved", "rejected"]);

export const kinds = pgTable("kinds", {
  id: id(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  icon: text("icon").notNull().default("bookmark"),        // lucide icon name
  hasContent: boolean("has_content").notNull().default(false), // true → body editor, shows on Prompts page
  urlPattern: text("url_pattern"),                          // e.g. "github.com/*/*"
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
});

export const categories = pgTable("categories", {
  id: id(),
  parentId: text("parent_id").references((): AnyPgColumn => categories.id, { onDelete: "restrict" }),
  scope: categoryScope("scope").notNull().default("library"),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  path: text("path").notNull(),                 // "design/inspiration/portfolios"
  description: text("description"),
  icon: text("icon"),                           // lucide name, top level only
  color: text("color"),                         // hex from the 8 category colours, top level only
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  uniqueIndex("categories_scope_path_unique").on(t.scope, t.path),
  index("categories_parent_idx").on(t.parentId),
]);

export const tags = pgTable("tags", {
  id: id(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  createdAt: createdAt(),
});

export const bookmarks = pgTable("bookmarks", {
  id: id(),
  legacyId: text("legacy_id").unique(),         // id from the old schema (import only)
  kindId: text("kind_id").notNull().references(() => kinds.id, { onDelete: "restrict" }),
  categoryId: text("category_id").references(() => categories.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  url: text("url"),                             // null for prompts written in devbin
  domain: text("domain"),                       // "github.com" (no www)
  description: text("description"),
  notes: text("notes"),                         // "when / why to use it" — used by AI search
  content: text("content"),                     // prompt body (kinds with hasContent)
  imageUrl: text("image_url"),
  visibility: visibility("visibility").notNull().default("public"),
  pinnedAt: timestamp("pinned_at", { withTimezone: true }),
  clickCount: integer("click_count").notNull().default(0),
  copyCount: integer("copy_count").notNull().default(0),
  embedding: vector("embedding", { dimensions: 768 }),
  embeddedAt: timestamp("embedded_at", { withTimezone: true }),
  searchTsv: tsvector("search_tsv").generatedAlwaysAs(
    (): SQL => sql`setweight(to_tsvector('english', coalesce(${bookmarks.title}, '')), 'A') ||
                   setweight(to_tsvector('english', coalesce(${bookmarks.description}, '')), 'B') ||
                   setweight(to_tsvector('english', coalesce(${bookmarks.notes}, '')), 'B') ||
                   setweight(to_tsvector('english', coalesce(${bookmarks.domain}, '')), 'C')`
  ),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  uniqueIndex("bookmarks_url_unique").on(t.url).where(sql`${t.url} is not null`),
  index("bookmarks_category_idx").on(t.categoryId),
  index("bookmarks_kind_idx").on(t.kindId),
  index("bookmarks_created_idx").on(t.createdAt),
  index("bookmarks_search_idx").using("gin", t.searchTsv),
  index("bookmarks_embedding_idx").using("hnsw", t.embedding.op("vector_cosine_ops")),
]);

export const bookmarkTags = pgTable("bookmark_tags", {
  bookmarkId: text("bookmark_id").notNull().references(() => bookmarks.id, { onDelete: "cascade" }),
  tagId: text("tag_id").notNull().references(() => tags.id, { onDelete: "cascade" }),
}, (t) => [
  primaryKey({ columns: [t.bookmarkId, t.tagId] }),
  index("bookmark_tags_tag_idx").on(t.tagId),
]);

export const suggestions = pgTable("suggestions", {
  id: id(),
  url: text("url").notNull(),
  note: text("note"),
  email: text("email"),
  status: suggestionStatus("status").notNull().default("pending"),
  ipHash: text("ip_hash"),
  createdAt: createdAt(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),                // e.g. "search:<ipHash>"
  count: integer("count").notNull().default(0),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
});

// relations
export const kindsRelations = relations(kinds, ({ many }) => ({ bookmarks: many(bookmarks) }));
export const categoriesRelations = relations(categories, ({ one, many }) => ({
  parent: one(categories, { fields: [categories.parentId], references: [categories.id], relationName: "tree" }),
  children: many(categories, { relationName: "tree" }),
  bookmarks: many(bookmarks),
}));
export const bookmarksRelations = relations(bookmarks, ({ one, many }) => ({
  kind: one(kinds, { fields: [bookmarks.kindId], references: [kinds.id] }),
  category: one(categories, { fields: [bookmarks.categoryId], references: [categories.id] }),
  tags: many(bookmarkTags),
}));
export const tagsRelations = relations(tags, ({ many }) => ({ bookmarks: many(bookmarkTags) }));
export const bookmarkTagsRelations = relations(bookmarkTags, ({ one }) => ({
  bookmark: one(bookmarks, { fields: [bookmarkTags.bookmarkId], references: [bookmarks.id] }),
  tag: one(tags, { fields: [bookmarkTags.tagId], references: [tags.id] }),
}));
```
If `drizzle-kit generate` fails on any line (for example the generated column or the HNSW index), do not remove the feature: keep the column in the schema and add the failing part as raw SQL in a third custom migration (`bunx drizzle-kit generate --custom --name search_indexes`), then tell the owner what you changed.

---

## Appendix B — Import rules (`scripts/import-bookmarks.ts`)

Inputs: `migration/export.json` (`bookmarks[]`: `id, type, oldCategory, title, url, description, imageUrl, content, createdAt, tags`) and `migration/bookmark-map.json` (array of `{ oldId, title, url, oldCategory, newCategory, kind, tags, visibility, duplicateOf, skip }`).

1. For each map entry: skip it if `skip === true` or `duplicateOf !== null`.
2. Find the export row with `id === oldId`. If missing, stop with an error.
3. **Kind:** look up `kinds.slug === entry.kind`.
4. **Category:** if `entry.newCategory` is null → `categoryId = null`. If it starts with `prompts-` → the category with `scope = 'prompts'` and `path = entry.newCategory`. Otherwise → `scope = 'library'` and `path = entry.newCategory`. If not found, stop with an error.
5. **Bookmark row:** `legacyId = oldId`, `title = entry.title` (trimmed), `url = export.url` (null for prompts), `domain` = hostname without `www.` (null if no URL), `description = export.description`, `content = export.content`, `imageUrl = export.imageUrl`, `notes = null`, `visibility = entry.visibility`, `createdAt = export.createdAt` (keep the original date), `kindId`, `categoryId`.
6. Upsert by `legacyId` (`onConflictDoUpdate`), so re-running updates instead of duplicating.
7. **Tags:** for each name in `entry.tags` (already normalised): upsert into `tags` by `slug` (`name = slug = the tag`), then insert into `bookmark_tags` with `onConflictDoNothing`.
8. Print a summary: inserted/updated counts, per top-level category counts, total tags.

---

## Appendix C — Rate limiting (`src/lib/rate-limit.ts`)

Fixed window in Postgres:
```ts
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<{ ok: boolean }>
```
One SQL statement:
```sql
INSERT INTO rate_limits (key, count, window_start) VALUES ($key, 1, now())
ON CONFLICT (key) DO UPDATE SET
  count = CASE WHEN rate_limits.window_start < now() - make_interval(secs => $window) THEN 1 ELSE rate_limits.count + 1 END,
  window_start = CASE WHEN rate_limits.window_start < now() - make_interval(secs => $window) THEN now() ELSE rate_limits.window_start END
RETURNING count;
```
`ok = count <= limit`. IP: first value of `x-forwarded-for`, else `x-real-ip`, else `"unknown"`. Never store raw IPs: key on `sha256(ip + BETTER_AUTH_SECRET)` (first 32 hex chars). Limits used in this plan: clicks/copies 60/min, palette search 60/min, home search 30/min, suggestions 5/hour, explain 30/day per pro user.

---

## Appendix D — Explanation prompt (Phase 12)

**System instruction:**
```
You help a developer choose tools from their personal bookmark library.
You will get the developer's request and a numbered list of bookmarks (id, title, kind, category, description, notes).
Only talk about the bookmarks in the list. Never invent tools, links or facts that are not in the list.
Answer in JSON Lines, nothing else:
- First line: {"summary": "<2 to 4 sentences. Recommend which bookmarks to use for what, in order of usefulness. Mention them by title.>"}
- Then one line per bookmark you would recommend, best first: {"id": "<bookmark id>", "why": "<one short sentence, max 18 words, saying when to use it for this request>"}
Skip bookmarks that do not fit the request. Plain text inside the strings, no markdown.
```
**User message:**
```
Request: {query}

Bookmarks:
1. id={id} | {title} | {kind} | {category path}
   {description}
   Notes: {notes}
2. ...
```
Parse each streamed line with `JSON.parse` inside try/catch; ignore lines that fail to parse.
