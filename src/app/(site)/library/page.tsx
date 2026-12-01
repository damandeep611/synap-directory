import type { Metadata } from "next";
import { Suspense } from "react";
import { getViewer } from "@/lib/viewer";
import {
  getAllLibraryCategories,
  getTagsInCategory,
  listBookmarks,
  type BookmarkSort,
} from "@/lib/queries/bookmarks";
import { LibraryView } from "@/components/library/LibraryView";

export const metadata: Metadata = {
  title: "Library",
  description: "Browse every saved tool, library, repo, model, and article.",
};

type LibraryPageProps = {
  searchParams: Promise<{
    tags?: string;
    sort?: string;
    view?: string;
    added?: string;
    q?: string;
    b?: string;
  }>;
};

function parseSort(raw?: string): BookmarkSort {
  if (raw === "oldest" || raw === "name" || raw === "most-used") return raw;
  return "newest";
}

export default async function LibraryPage({ searchParams }: LibraryPageProps) {
  const params = await searchParams;
  const viewer = await getViewer();

  const activeTags = params.tags
    ? params.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    : [];
  const activeSort = parseSort(params.sort);
  const activeView = params.view === "list" ? "list" : "grid";
  const addedWithinDays = params.added === "7d" ? 7 : undefined;
  const activeQuery = params.q?.trim() ?? "";

  const [items, availableTags, allCategories] = await Promise.all([
    listBookmarks(viewer, {
      tags: activeTags,
      sort: activeSort,
      addedWithinDays,
      search: activeQuery || undefined,
    }),
    getTagsInCategory(viewer),
    viewer.isAdmin ? getAllLibraryCategories() : Promise.resolve([]),
  ]);

  const title = addedWithinDays ? "Recently added" : "Library";
  const tagline = addedWithinDays
    ? "Saved in the last 7 days"
    : "Every tool, repo, model and article worth keeping";

  return (
    <Suspense fallback={null}>
      <LibraryView
        title={title}
        subtitle=""
        tagline={tagline}
        hideHeader
        items={items}
        availableTags={availableTags}
        allCategories={allCategories}
        isAdmin={viewer.isAdmin}
        activeSort={activeSort}
        activeView={activeView}
        activeTags={activeTags}
        activeQuery={activeQuery}
        activeDetailId={params.b ?? null}
      />
    </Suspense>
  );
}
