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
  icon: text("icon").notNull().default("bookmark"),
  hasContent: boolean("has_content").notNull().default(false),
  urlPattern: text("url_pattern"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
});

export const categories = pgTable("categories", {
  id: id(),
  parentId: text("parent_id").references((): AnyPgColumn => categories.id, { onDelete: "restrict" }),
  scope: categoryScope("scope").notNull().default("library"),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  path: text("path").notNull(),
  description: text("description"),
  icon: text("icon"),
  color: text("color"),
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
  legacyId: text("legacy_id").unique(),
  kindId: text("kind_id").notNull().references(() => kinds.id, { onDelete: "restrict" }),
  categoryId: text("category_id").references(() => categories.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  url: text("url"),
  domain: text("domain"),
  description: text("description"),
  notes: text("notes"),
  content: text("content"),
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
  key: text("key").primaryKey(),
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
