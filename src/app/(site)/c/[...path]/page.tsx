import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getViewer } from "@/lib/viewer";
import {
  getAllLibraryCategories,
  getCategoryByPath,
  getCategoryTabs,
  getTagsInCategory,
  listBookmarks,
  type BookmarkSort,
} from "@/lib/queries/bookmarks";
import { LibraryView } from "@/components/library/LibraryView";

type CategoryPageProps = {
  params: Promise<{ path: string[] }>;
  searchParams: Promise<{
    tags?: string;
    sort?: string;
    view?: string;
    q?: string;
    b?: string;
  }>;
};

function parseSort(raw?: string): BookmarkSort {
  if (raw === "oldest" || raw === "name" || raw === "most-used") return raw;
  return "newest";
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { path } = await params;
  const joined = path.join("/");
  const category = await getCategoryByPath(joined);
  if (!category) {
    return { title: "Not found" };
  }
  const description =
    category.description ??
    `Curated ${category.name} tools, libraries, repos and resources on devbin.`;
  return {
    title: category.name,
    description,
    openGraph: {
      title: `${category.name} · devbin`,
      description,
      type: "website",
    },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: CategoryPageProps) {
  const { path } = await params;
  const sp = await searchParams;
  const joinedPath = path.join("/");

  const category = await getCategoryByPath(joinedPath);
  if (!category) {
    notFound();
  }

  const viewer = await getViewer();
  const activeTags = sp.tags
    ? sp.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    : [];
  const activeSort = parseSort(sp.sort);
  const activeView = sp.view === "list" ? "list" : "grid";
  const activeQuery = sp.q?.trim() ?? "";

  const [items, tabs, availableTags, allCategories] = await Promise.all([
    listBookmarks(viewer, {
      categoryPath: category.path,
      includeDescendants: true,
      tags: activeTags,
      sort: activeSort,
      search: activeQuery || undefined,
    }),
    getCategoryTabs(viewer, category),
    getTagsInCategory(viewer, category.path),
    viewer.isAdmin ? getAllLibraryCategories() : Promise.resolve([]),
  ]);

  return (
    <Suspense fallback={null}>
      <LibraryView
        title={category.name}
        subtitle={category.description ?? ""}
        category={category}
        tabs={tabs}
        items={items}
        availableTags={availableTags}
        allCategories={allCategories}
        isAdmin={viewer.isAdmin}
        activeSort={activeSort}
        activeView={activeView}
        activeTags={activeTags}
        activeQuery={activeQuery}
        activeDetailId={sp.b ?? null}
      />
    </Suspense>
  );
}
