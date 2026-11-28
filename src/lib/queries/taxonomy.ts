import { asc, count, eq } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { bookmarks, bookmarkTags, categories, kinds, tags } from "@/db/schema/content";

export type CategoryScope = "library" | "prompts";

export type TaxonomyCategory = {
  id: string;
  parentId: string | null;
  scope: CategoryScope;
  name: string;
  slug: string;
  path: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  sortOrder: number;
  directCount: number;
  subtreeCount: number;
};

export type TaxonomyKind = {
  id: string;
  name: string;
  slug: string;
  icon: string;
  hasContent: boolean;
  urlPattern: string | null;
  sortOrder: number;
  bookmarkCount: number;
};

export type TaxonomyTag = {
  id: string;
  name: string;
  slug: string;
  bookmarkCount: number;
  mostlyIn: string[];
};

export type TagSuggestion =
  | {
      id: string;
      type: "merge";
      sourceId: string;
      sourceName: string;
      sourceCount: number;
      targetId: string;
      targetName: string;
      targetCount: number;
    }
  | {
      id: string;
      type: "delete_unused";
      count: number;
    };

export type TaxonomyData = {
  categories: TaxonomyCategory[];
  kinds: TaxonomyKind[];
  tags: TaxonomyTag[];
  tagSuggestions: TagSuggestion[];
};

function tagDuplicateKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .replace(/s$/, "")
    .replace(/js$/, "");
}

export async function getTaxonomyData(): Promise<TaxonomyData> {
  const [catRows, catCountRows, kindRows, kindCountRows, tagRows, tagLinkRows] =
    await Promise.all([
      db
        .select()
        .from(categories)
        .orderBy(asc(categories.sortOrder), asc(categories.name)),
      db
        .select({
          categoryId: bookmarks.categoryId,
          total: count(),
        })
        .from(bookmarks)
        .groupBy(bookmarks.categoryId),
      db
        .select()
        .from(kinds)
        .orderBy(asc(kinds.sortOrder), asc(kinds.name)),
      db
        .select({
          kindId: bookmarks.kindId,
          total: count(),
        })
        .from(bookmarks)
        .groupBy(bookmarks.kindId),
      db.select().from(tags).orderBy(asc(tags.name)),
      db
        .select({
          tagId: bookmarkTags.tagId,
          categoryId: bookmarks.categoryId,
        })
        .from(bookmarkTags)
        .innerJoin(bookmarks, eq(bookmarkTags.bookmarkId, bookmarks.id)),
    ]);

  // Category direct & subtree counts + root ancestor lookup
  const directCatCounts = new Map<string, number>();
  for (const row of catCountRows) {
    if (row.categoryId) {
      directCatCounts.set(row.categoryId, Number(row.total));
    }
  }

  const catById = new Map(catRows.map((c) => [c.id, c]));
  const childrenByParent = new Map<string, string[]>();
  for (const c of catRows) {
    if (c.parentId) {
      const list = childrenByParent.get(c.parentId) ?? [];
      list.push(c.id);
      childrenByParent.set(c.parentId, list);
    }
  }

  const subtreeCache = new Map<string, number>();
  function computeSubtreeCount(id: string): number {
    const cached = subtreeCache.get(id);
    if (cached !== undefined) return cached;
    let sum = directCatCounts.get(id) ?? 0;
    for (const childId of childrenByParent.get(id) ?? []) {
      sum += computeSubtreeCount(childId);
    }
    subtreeCache.set(id, sum);
    return sum;
  }

  function findRootCategory(catId: string): (typeof catRows)[number] | null {
    let cur = catById.get(catId);
    const seen = new Set<string>();
    while (cur?.parentId) {
      if (seen.has(cur.id)) break;
      seen.add(cur.id);
      const parent = catById.get(cur.parentId);
      if (!parent) break;
      cur = parent;
    }
    return cur ?? null;
  }

  const taxonomyCategories: TaxonomyCategory[] = catRows.map((c) => ({
    id: c.id,
    parentId: c.parentId,
    scope: c.scope,
    name: c.name,
    slug: c.slug,
    path: c.path,
    description: c.description,
    icon: c.icon,
    color: c.color,
    sortOrder: c.sortOrder,
    directCount: directCatCounts.get(c.id) ?? 0,
    subtreeCount: computeSubtreeCount(c.id),
  }));

  // Kinds
  const kindCounts = new Map<string, number>();
  for (const row of kindCountRows) {
    kindCounts.set(row.kindId, Number(row.total));
  }
  const taxonomyKinds: TaxonomyKind[] = kindRows.map((k) => ({
    id: k.id,
    name: k.name,
    slug: k.slug,
    icon: k.icon,
    hasContent: k.hasContent,
    urlPattern: k.urlPattern,
    sortOrder: k.sortOrder,
    bookmarkCount: kindCounts.get(k.id) ?? 0,
  }));

  // Tags
  const tagCounts = new Map<string, number>();
  const tagRootCatCounts = new Map<string, Map<string, number>>();
  for (const link of tagLinkRows) {
    tagCounts.set(link.tagId, (tagCounts.get(link.tagId) ?? 0) + 1);
    if (link.categoryId) {
      const root = findRootCategory(link.categoryId);
      if (root) {
        let catMap = tagRootCatCounts.get(link.tagId);
        if (!catMap) {
          catMap = new Map();
          tagRootCatCounts.set(link.tagId, catMap);
        }
        catMap.set(root.name, (catMap.get(root.name) ?? 0) + 1);
      }
    }
  }

  const taxonomyTags: TaxonomyTag[] = tagRows
    .map((t) => {
      const catMap = tagRootCatCounts.get(t.id);
      const mostlyIn = catMap
        ? Array.from(catMap.entries())
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
            .slice(0, 2)
            .map(([name]) => name)
        : [];
      return {
        id: t.id,
        name: t.name,
        slug: t.slug,
        bookmarkCount: tagCounts.get(t.id) ?? 0,
        mostlyIn,
      };
    })
    .sort((a, b) => b.bookmarkCount - a.bookmarkCount || a.name.localeCompare(b.name));

  // Tag cleanup suggestions
  const tagSuggestions: TagSuggestion[] = [];
  const dupGroups = new Map<string, TaxonomyTag[]>();
  for (const t of taxonomyTags) {
    const key = tagDuplicateKey(t.name);
    if (!key) continue;
    const list = dupGroups.get(key) ?? [];
    list.push(t);
    dupGroups.set(key, list);
  }

  for (const group of dupGroups.values()) {
    if (group.length < 2) continue;
    const sorted = [...group].sort(
      (a, b) =>
        b.bookmarkCount - a.bookmarkCount ||
        a.name.length - b.name.length ||
        a.name.localeCompare(b.name)
    );
    const target = sorted[0];
    for (const source of sorted.slice(1)) {
      tagSuggestions.push({
        id: `merge:${source.id}:${target.id}`,
        type: "merge",
        sourceId: source.id,
        sourceName: source.name,
        sourceCount: source.bookmarkCount,
        targetId: target.id,
        targetName: target.name,
        targetCount: target.bookmarkCount,
      });
    }
  }

  const unusedCount = taxonomyTags.filter((t) => t.bookmarkCount === 0).length;
  if (unusedCount > 0) {
    tagSuggestions.push({
      id: "delete-unused",
      type: "delete_unused",
      count: unusedCount,
    });
  }

  return {
    categories: taxonomyCategories,
    kinds: taxonomyKinds,
    tags: taxonomyTags,
    tagSuggestions,
  };
}
