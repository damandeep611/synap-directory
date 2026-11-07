import {
  pgTable,
  text,
  timestamp,
  integer,
  index,
  uniqueIndex,
  primaryKey,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

/*
 * Polymorphic bookmark model
 * --------------------------
 * `bookmarks` holds what every item shares (category, type, dates, soft delete).
 * Exactly one extension row holds the type-specific fields:
 *   - apps_and_tools  -> links / tools        (kind "tool")
 *   - articles        -> external articles    (kind "article")
 *   - markdown_posts  -> prompts / md posts   (kind "post", shown only on /prompts)
 *
 * Why this shape: lists, counts, tags, ordering and the recycle bin all work on
 * the small shared table, while each type keeps its own NOT NULL columns
 * (a post has no URL, a tool has no markdown body) without a wide sparse table.
 *
 * Integrity is enforced in the DB, not just in app code:
 *   - UNIQUE(bookmark_id) on every extension  -> at most one row per bookmark
 *   - UNIQUE(url) on tools and articles        -> no exact-duplicate links
 *   - composite PK on bookmark_tags            -> no duplicate tag links
 */

// 1. Resource Types ("Link", "Article", "Tool", "Post")
export const resourceTypes = pgTable("resource_types", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 2. Sidebar Sections (headers like "Discover", "Directory")
export const sidebarSections = pgTable("sidebar_sections", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  slug: text("slug").notNull().unique(),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 3. Categories (items in the sidebar like "Web3", "AI")
export const categories = pgTable(
  "categories",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    sectionId: text("section_id").references(() => sidebarSections.id, {
      onDelete: "cascade",
    }),
    iconUrl: text("icon_url"),
    iconName: text("icon_name"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("categories_section_id_idx").on(t.sectionId)],
);

// 4. Bookmarks (shared fields). category_id NULL = "Unsorted".
export const bookmarks = pgTable(
  "bookmarks",
  {
    id: text("id").primaryKey(),
    resourceTypeId: text("resource_type_id")
      .notNull()
      .references(() => resourceTypes.id),
    categoryId: text("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    // Soft delete: non-null = in the recycle bin.
    deletedAt: timestamp("deleted_at"),
  },
  (t) => [
    index("bookmarks_category_created_idx").on(t.categoryId, t.createdAt),
    index("bookmarks_created_idx").on(t.createdAt),
    index("bookmarks_deleted_idx").on(t.deletedAt),
  ],
);

// Extension: Apps & Tools / Links
export const appsAndTools = pgTable(
  "apps_and_tools",
  {
    id: text("id").primaryKey(),
    bookmarkId: text("bookmark_id")
      .notNull()
      .references(() => bookmarks.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    toolName: text("tool_name").notNull(),
    description: text("description"),
    imageUrl: text("image_url"),
  },
  (t) => [
    uniqueIndex("apps_and_tools_bookmark_id_uq").on(t.bookmarkId),
    uniqueIndex("apps_and_tools_url_uq").on(t.url),
  ],
);

// Extension: Articles
export const articles = pgTable(
  "articles",
  {
    id: text("id").primaryKey(),
    bookmarkId: text("bookmark_id")
      .notNull()
      .references(() => bookmarks.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    imageUrl: text("image_url"),
  },
  (t) => [
    uniqueIndex("articles_bookmark_id_uq").on(t.bookmarkId),
    uniqueIndex("articles_url_uq").on(t.url),
  ],
);

// Extension: Markdown Posts (prompts)
export const markdownPosts = pgTable(
  "markdown_posts",
  {
    id: text("id").primaryKey(),
    bookmarkId: text("bookmark_id")
      .notNull()
      .references(() => bookmarks.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    content: text("content").notNull(),
  },
  (t) => [uniqueIndex("markdown_posts_bookmark_id_uq").on(t.bookmarkId)],
);

// Tags (scoped to a category)
export const tags = pgTable(
  "tags",
  {
    id: text("id").primaryKey(),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("tags_category_slug_uq").on(t.categoryId, t.slug)],
);

// Bookmark <-> Tag junction
export const bookmarkTags = pgTable(
  "bookmark_tags",
  {
    bookmarkId: text("bookmark_id")
      .notNull()
      .references(() => bookmarks.id, { onDelete: "cascade" }),
    tagId: text("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.bookmarkId, t.tagId] }),
    index("bookmark_tags_tag_id_idx").on(t.tagId),
  ],
);

// Public submissions waiting for admin review
export const submissions = pgTable(
  "submissions",
  {
    id: text("id").primaryKey(),
    kind: text("kind").notNull(), // "link" | "prompt"
    url: text("url"),
    title: text("title").notNull(),
    description: text("description"),
    content: text("content"),
    contact: text("contact"),
    status: text("status").default("pending").notNull(), // pending | approved | rejected
    ipHash: text("ip_hash").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    reviewedAt: timestamp("reviewed_at"),
  },
  (t) => [
    index("submissions_status_created_idx").on(t.status, t.createdAt),
    index("submissions_ip_created_idx").on(t.ipHash, t.createdAt),
  ],
);

// Relations

export const resourceTypesRelations = relations(resourceTypes, ({ many }) => ({
  bookmarks: many(bookmarks),
}));

export const sidebarSectionsRelations = relations(sidebarSections, ({ many }) => ({
  categories: many(categories),
}));

export const categoriesRelations = relations(categories, ({ one, many }) => ({
  section: one(sidebarSections, {
    fields: [categories.sectionId],
    references: [sidebarSections.id],
  }),
  bookmarks: many(bookmarks),
  tags: many(tags),
}));

export const bookmarksRelations = relations(bookmarks, ({ one, many }) => ({
  resourceType: one(resourceTypes, {
    fields: [bookmarks.resourceTypeId],
    references: [resourceTypes.id],
  }),
  category: one(categories, {
    fields: [bookmarks.categoryId],
    references: [categories.id],
  }),
  appsAndTool: one(appsAndTools),
  article: one(articles),
  markdownPost: one(markdownPosts),
  tags: many(bookmarkTags),
}));

export const appsAndToolsRelations = relations(appsAndTools, ({ one }) => ({
  bookmark: one(bookmarks, {
    fields: [appsAndTools.bookmarkId],
    references: [bookmarks.id],
  }),
}));

export const articlesRelations = relations(articles, ({ one }) => ({
  bookmark: one(bookmarks, {
    fields: [articles.bookmarkId],
    references: [bookmarks.id],
  }),
}));

export const markdownPostsRelations = relations(markdownPosts, ({ one }) => ({
  bookmark: one(bookmarks, {
    fields: [markdownPosts.bookmarkId],
    references: [bookmarks.id],
  }),
}));

export const tagsRelations = relations(tags, ({ one, many }) => ({
  category: one(categories, {
    fields: [tags.categoryId],
    references: [categories.id],
  }),
  bookmarks: many(bookmarkTags),
}));

export const bookmarkTagsRelations = relations(bookmarkTags, ({ one }) => ({
  bookmark: one(bookmarks, {
    fields: [bookmarkTags.bookmarkId],
    references: [bookmarks.id],
  }),
  tag: one(tags, {
    fields: [bookmarkTags.tagId],
    references: [tags.id],
  }),
}));
