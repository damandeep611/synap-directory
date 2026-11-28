import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNotNull,
  like,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { db } from "@/db/drizzle";
import {
  bookmarks,
  bookmarkTags,
  categories,
  kinds,
  tags,
} from "@/db/schema/content";
import type { Viewer } from "@/lib/viewer";

export type BookmarkSort = "newest" | "oldest" | "name" | "most-used";

export type BookmarkItem = {
  id: string;
  title: string;
  url: string | null;
  domain: string | null;
  description: string | null;
  notes: string | null;
  imageUrl: string | null;
  kindId: string;
  kindName: string;
  kindSlug: string;
  categoryId: string | null;
  categoryPath: string | null;
  categoryName: string | null;
  categoryBreadcrumb: string | null;
  categoryIcon: string | null;
  categoryColor: string | null;
  tags: { id: string; name: string; slug: string }[];
  createdAt: string;
  clickCount: number;
  pinnedAt: string | null;
  visibility: "public" | "pro";
};

export type CategoryInfo = {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  path: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  ancestors: { id: string; name: string; path: string }[];
};

export type CategoryTab = {
  id: string;
  name: string;
  path: string;
  count: number;
  isAll?: boolean;
};

export type TagCount = {
  id: string;
  name: string;
  slug: string;
  count: number;
};

export type CategoryOption = {
  id: string;
  parentId: string | null;
  name: string;
  path: string;
  depth: number;
};

function visFilter(viewer: Viewer) {
  return viewer.canSeePro ? undefined : eq(bookmarks.visibility, "public");
}

async function getLibraryCategoryMaps() {
  const all = await db
    .select({
      id: categories.id,
      parentId: categories.parentId,
      name: categories.name,
      slug: categories.slug,
      path: categories.path,
      description: categories.description,
      icon: categories.icon,
      color: categories.color,
      sortOrder: categories.sortOrder,
    })
    .from(categories)
    .where(eq(categories.scope, "library"))
    .orderBy(categories.sortOrder, categories.name);

  const byId = new Map(all.map((c) => [c.id, c]));
  const byPath = new Map(all.map((c) => [c.path, c]));

  function getBreadcrumb(catId: string | null): {
    breadcrumb: string | null;
    topIcon: string | null;
    topColor: string | null;
  } {
    if (!catId) return { breadcrumb: null, topIcon: null, topColor: null };
    const names: string[] = [];
    let cur = byId.get(catId);
    let topIcon: string | null = null;
    let topColor: string | null = null;
    while (cur) {
      names.unshift(cur.name);
      if (!cur.parentId) {
        topIcon = cur.icon;
        topColor = cur.color;
      }
      cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    }
    return {
      breadcrumb: names.join(" / "),
      topIcon,
      topColor,
    };
  }

  return { all, byId, byPath, getBreadcrumb };
}

export async function listBookmarks(
  viewer: Viewer,
  options: {
    categoryPath?: string;
    includeDescendants?: boolean;
    tags?: string[];
    sort?: BookmarkSort;
    addedWithinDays?: number;
    search?: string;
    limit?: number;
    offset?: number;
  } = {}
): Promise<BookmarkItem[]> {
  const {
    categoryPath,
    includeDescendants = true,
    tags: filterTags = [],
    sort = "newest",
    addedWithinDays,
    search,
    limit = 200,
    offset = 0,
  } = options;

  const { getBreadcrumb } = await getLibraryCategoryMaps();

  const conditions = [eq(kinds.hasContent, false)];
  const vis = visFilter(viewer);
  if (vis) conditions.push(vis);

  if (categoryPath) {
    if (includeDescendants) {
      conditions.push(
        or(
          eq(categories.path, categoryPath),
          like(categories.path, `${categoryPath}/%`)
        )!
      );
    } else {
      conditions.push(eq(categories.path, categoryPath));
    }
  }

  if (addedWithinDays && addedWithinDays > 0) {
    const since = new Date(Date.now() - addedWithinDays * 24 * 60 * 60 * 1000);
    conditions.push(gte(bookmarks.createdAt, since));
  }

  if (search && search.trim() !== "") {
    const q = `%${search.trim()}%`;
    conditions.push(
      or(
        ilike(bookmarks.title, q),
        ilike(bookmarks.description, q),
        ilike(bookmarks.domain, q),
        ilike(bookmarks.notes, q)
      )!
    );
  }

  if (filterTags.length > 0) {
    for (const slug of filterTags) {
      conditions.push(
        sql`EXISTS (
          SELECT 1 FROM bookmark_tags bt
          INNER JOIN tags t ON t.id = bt.tag_id
          WHERE bt.bookmark_id = ${bookmarks.id} AND t.slug = ${slug}
        )`
      );
    }
  }

  const orderBy =
    sort === "oldest"
      ? [asc(bookmarks.createdAt)]
      : sort === "name"
        ? [asc(bookmarks.title)]
        : sort === "most-used"
          ? [desc(bookmarks.clickCount), desc(bookmarks.createdAt)]
          : [desc(bookmarks.createdAt)];

  const rows = await db
    .select({
      id: bookmarks.id,
      title: bookmarks.title,
      url: bookmarks.url,
      domain: bookmarks.domain,
      description: bookmarks.description,
      notes: bookmarks.notes,
      imageUrl: bookmarks.imageUrl,
      kindId: bookmarks.kindId,
      kindName: kinds.name,
      kindSlug: kinds.slug,
      categoryId: bookmarks.categoryId,
      categoryPath: categories.path,
      categoryName: categories.name,
      createdAt: bookmarks.createdAt,
      clickCount: bookmarks.clickCount,
      pinnedAt: bookmarks.pinnedAt,
      visibility: bookmarks.visibility,
    })
    .from(bookmarks)
    .innerJoin(kinds, eq(bookmarks.kindId, kinds.id))
    .leftJoin(categories, eq(bookmarks.categoryId, categories.id))
    .where(and(...conditions))
    .orderBy(...orderBy)
    .limit(limit)
    .offset(offset);

  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.id);
  const tagRows = await db
    .select({
      bookmarkId: bookmarkTags.bookmarkId,
      id: tags.id,
      name: tags.name,
      slug: tags.slug,
    })
    .from(bookmarkTags)
    .innerJoin(tags, eq(bookmarkTags.tagId, tags.id))
    .where(inArray(bookmarkTags.bookmarkId, ids))
    .orderBy(asc(tags.name));

  const tagsByBookmark = new Map<
    string,
    { id: string; name: string; slug: string }[]
  >();
  for (const tr of tagRows) {
    const list = tagsByBookmark.get(tr.bookmarkId) ?? [];
    list.push({ id: tr.id, name: tr.name, slug: tr.slug });
    tagsByBookmark.set(tr.bookmarkId, list);
  }

  return rows.map((r) => {
    const meta = getBreadcrumb(r.categoryId);
    return {
      id: r.id,
      title: r.title,
      url: r.url,
      domain: r.domain,
      description: r.description,
      notes: r.notes,
      imageUrl: r.imageUrl,
      kindId: r.kindId,
      kindName: r.kindName,
      kindSlug: r.kindSlug,
      categoryId: r.categoryId,
      categoryPath: r.categoryPath,
      categoryName: r.categoryName,
      categoryBreadcrumb: meta.breadcrumb,
      categoryIcon: meta.topIcon,
      categoryColor: meta.topColor,
      tags: tagsByBookmark.get(r.id) ?? [],
      createdAt: r.createdAt.toISOString(),
      clickCount: r.clickCount,
      pinnedAt: r.pinnedAt ? r.pinnedAt.toISOString() : null,
      visibility: r.visibility,
    };
  });
}

export async function getCategoryByPath(
  path: string
): Promise<CategoryInfo | null> {
  const { byId, byPath } = await getLibraryCategoryMaps();
  const cat = byPath.get(path);
  if (!cat) return null;

  const ancestors: { id: string; name: string; path: string }[] = [];
  let cur = cat.parentId ? byId.get(cat.parentId) : undefined;
  let topIcon = cat.icon;
  let topColor = cat.color;
  while (cur) {
    ancestors.unshift({ id: cur.id, name: cur.name, path: cur.path });
    if (!cur.parentId) {
      topIcon = cur.icon;
      topColor = cur.color;
    }
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }

  return {
    id: cat.id,
    parentId: cat.parentId,
    name: cat.name,
    slug: cat.slug,
    path: cat.path,
    description: cat.description,
    icon: topIcon,
    color: topColor,
    ancestors,
  };
}

export async function getCategoryTabs(
  viewer: Viewer,
  category: CategoryInfo
): Promise<CategoryTab[]> {
  const { all, byId } = await getLibraryCategoryMaps();
  const vis = visFilter(viewer);

  const directChildren = all.filter((c) => c.parentId === category.id);
  let parentForTabs = category;
  let tabNodes = directChildren;

  if (directChildren.length === 0 && category.parentId) {
    const parent = byId.get(category.parentId);
    if (parent) {
      parentForTabs = {
        id: parent.id,
        parentId: parent.parentId,
        name: parent.name,
        slug: parent.slug,
        path: parent.path,
        description: parent.description,
        icon: parent.icon,
        color: parent.color,
        ancestors: [],
      };
      tabNodes = all.filter((c) => c.parentId === parent.id);
    }
  }

  if (tabNodes.length === 0) return [];

  // Count visible bookmarks per category
  const countRows = await db
    .select({
      categoryPath: categories.path,
      count: sql<number>`count(*)::int`,
    })
    .from(bookmarks)
    .innerJoin(kinds, eq(bookmarks.kindId, kinds.id))
    .innerJoin(categories, eq(bookmarks.categoryId, categories.id))
    .where(
      and(
        eq(kinds.hasContent, false),
        vis,
        or(
          eq(categories.path, parentForTabs.path),
          like(categories.path, `${parentForTabs.path}/%`)
        )
      )
    )
    .groupBy(categories.path);

  const countSubtree = (prefix: string) => {
    let total = 0;
    for (const row of countRows) {
      if (
        row.categoryPath === prefix ||
        row.categoryPath.startsWith(`${prefix}/`)
      ) {
        total += Number(row.count);
      }
    }
    return total;
  };

  const tabs: CategoryTab[] = [
    {
      id: parentForTabs.id,
      name: "All",
      path: parentForTabs.path,
      count: countSubtree(parentForTabs.path),
      isAll: true,
    },
    ...tabNodes.map((child) => ({
      id: child.id,
      name: child.name,
      path: child.path,
      count: countSubtree(child.path),
    })),
  ];

  return tabs;
}

export async function getTagsInCategory(
  viewer: Viewer,
  categoryPath?: string
): Promise<TagCount[]> {
  const vis = visFilter(viewer);
  const conditions = [eq(kinds.hasContent, false)];
  if (vis) conditions.push(vis);
  if (categoryPath) {
    conditions.push(
      or(
        eq(categories.path, categoryPath),
        like(categories.path, `${categoryPath}/%`)
      )!
    );
  }

  const rows = await db
    .select({
      id: tags.id,
      name: tags.name,
      slug: tags.slug,
      count: sql<number>`count(distinct ${bookmarks.id})::int`,
    })
    .from(tags)
    .innerJoin(bookmarkTags, eq(tags.id, bookmarkTags.tagId))
    .innerJoin(bookmarks, eq(bookmarkTags.bookmarkId, bookmarks.id))
    .innerJoin(kinds, eq(bookmarks.kindId, kinds.id))
    .leftJoin(categories, eq(bookmarks.categoryId, categories.id))
    .where(and(...conditions))
    .groupBy(tags.id, tags.name, tags.slug)
    .orderBy(desc(sql`count(distinct ${bookmarks.id})`), asc(tags.name));

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    count: Number(r.count),
  }));
}

export async function getRelatedBookmarks(
  viewer: Viewer,
  bookmark: BookmarkItem
): Promise<BookmarkItem[]> {
  const vis = visFilter(viewer);
  const baseCond = [eq(kinds.hasContent, false), ne(bookmarks.id, bookmark.id)];
  if (vis) baseCond.push(vis);

  const relatedIds: string[] = [];

  const [source] = await db
    .select({ embedding: bookmarks.embedding })
    .from(bookmarks)
    .where(eq(bookmarks.id, bookmark.id))
    .limit(1);

  if (source?.embedding && source.embedding.length > 0) {
    const vecLiteral = `[${source.embedding.join(",")}]`;
    const nearest = await db
      .select({ id: bookmarks.id })
      .from(bookmarks)
      .innerJoin(kinds, eq(bookmarks.kindId, kinds.id))
      .where(and(...baseCond, isNotNull(bookmarks.embedding)))
      .orderBy(sql`${bookmarks.embedding} <=> ${vecLiteral}::vector`)
      .limit(3);
    relatedIds.push(...nearest.map((r) => r.id));
  }

  if (relatedIds.length < 3 && bookmark.categoryId) {
    const sameCat = await db
      .select({ id: bookmarks.id })
      .from(bookmarks)
      .innerJoin(kinds, eq(bookmarks.kindId, kinds.id))
      .where(
        and(
          ...baseCond,
          eq(bookmarks.categoryId, bookmark.categoryId),
          relatedIds.length > 0
            ? sql`${bookmarks.id} NOT IN (${sql.join(
                relatedIds.map((id) => sql`${id}`),
                sql`, `
              )})`
            : undefined
        )
      )
      .orderBy(desc(bookmarks.createdAt))
      .limit(3 - relatedIds.length);
    relatedIds.push(...sameCat.map((r) => r.id));
  }

  if (relatedIds.length < 3) {
    const extra = await db
      .select({ id: bookmarks.id })
      .from(bookmarks)
      .innerJoin(kinds, eq(bookmarks.kindId, kinds.id))
      .where(
        and(
          ...baseCond,
          relatedIds.length > 0
            ? sql`${bookmarks.id} NOT IN (${sql.join(
                relatedIds.map((id) => sql`${id}`),
                sql`, `
              )})`
            : undefined
        )
      )
      .orderBy(desc(bookmarks.createdAt))
      .limit(3 - relatedIds.length);
    relatedIds.push(...extra.map((r) => r.id));
  }

  if (relatedIds.length === 0) return [];
  const all = await listBookmarks(viewer, { limit: 200 });
  const byId = new Map(all.map((b) => [b.id, b]));
  return relatedIds
    .map((id) => byId.get(id))
    .filter((b): b is BookmarkItem => Boolean(b));
}

export async function getAllLibraryCategories(): Promise<CategoryOption[]> {
  const { all } = await getLibraryCategoryMaps();
  return all.map((c) => ({
    id: c.id,
    parentId: c.parentId,
    name: c.name,
    path: c.path,
    depth: c.path.split("/").length - 1,
  }));
}

export type ExplainBookmarkInput = {
  id: string;
  title: string;
  kindName: string;
  categoryBreadcrumb: string | null;
  description: string | null;
  notes: string | null;
};

export async function getBookmarksByIdsForExplain(
  viewer: Viewer,
  ids: string[]
): Promise<ExplainBookmarkInput[]> {
  if (ids.length === 0) return [];

  const allCats = await db
    .select({
      id: categories.id,
      parentId: categories.parentId,
      name: categories.name,
    })
    .from(categories);
  const catById = new Map(allCats.map((c) => [c.id, c]));

  function buildBreadcrumb(catId: string | null): string | null {
    if (!catId) return null;
    const names: string[] = [];
    let cur = catById.get(catId);
    while (cur) {
      names.unshift(cur.name);
      cur = cur.parentId ? catById.get(cur.parentId) : undefined;
    }
    return names.length > 0 ? names.join(" / ") : null;
  }

  const vis = visFilter(viewer);
  const conditions = [inArray(bookmarks.id, ids)];
  if (vis) conditions.push(vis);

  const rows = await db
    .select({
      id: bookmarks.id,
      title: bookmarks.title,
      kindName: kinds.name,
      categoryId: bookmarks.categoryId,
      description: bookmarks.description,
      notes: bookmarks.notes,
    })
    .from(bookmarks)
    .innerJoin(kinds, eq(bookmarks.kindId, kinds.id))
    .where(and(...conditions));

  const byId = new Map(
    rows.map((r) => [
      r.id,
      {
        id: r.id,
        title: r.title,
        kindName: r.kindName,
        categoryBreadcrumb: buildBreadcrumb(r.categoryId),
        description: r.description,
        notes: r.notes,
      },
    ])
  );

  return ids
    .map((id) => byId.get(id))
    .filter((b): b is ExplainBookmarkInput => Boolean(b));
}
