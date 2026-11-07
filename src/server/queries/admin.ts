import "server-only";
import { and, count, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { appsAndTools, articles, bookmarks, categories, markdownPosts, submissions } from "@/db/schema/content";
import { kindSql, titleSql, urlSql } from "./resource-sql";

export const LIBRARY_PAGE_SIZE = 50;

export type LibraryFilter = "all" | "unsorted";

export interface LibraryRow {
  id: string;
  kind: "tool" | "article" | "post";
  title: string;
  url: string;
  categoryId: string | null;
  categoryName: string | null;
  createdAt: Date;
  deletedAt: Date | null;
}

function libraryQuery() {
  return db
    .select({
      id: bookmarks.id,
      kind: kindSql,
      title: titleSql,
      url: urlSql,
      categoryId: bookmarks.categoryId,
      categoryName: categories.name,
      createdAt: bookmarks.createdAt,
      deletedAt: bookmarks.deletedAt,
    })
    .from(bookmarks)
    .leftJoin(appsAndTools, eq(appsAndTools.bookmarkId, bookmarks.id))
    .leftJoin(articles, eq(articles.bookmarkId, bookmarks.id))
    .leftJoin(markdownPosts, eq(markdownPosts.bookmarkId, bookmarks.id))
    .leftJoin(categories, eq(categories.id, bookmarks.categoryId));
}

/** Library tab: one page of live bookmarks. "unsorted" = links with no category. */
export async function getLibraryPage(page: number, filter: LibraryFilter) {
  const where =
    filter === "unsorted"
      ? and(isNull(bookmarks.deletedAt), isNull(bookmarks.categoryId), isNull(markdownPosts.id))
      : isNull(bookmarks.deletedAt);

  const [rows, [{ total }], [{ unsorted }]] = await Promise.all([
    libraryQuery()
      .where(where)
      .orderBy(desc(bookmarks.createdAt))
      .limit(LIBRARY_PAGE_SIZE)
      .offset((page - 1) * LIBRARY_PAGE_SIZE),
    db
      .select({ total: count() })
      .from(bookmarks)
      .leftJoin(markdownPosts, eq(markdownPosts.bookmarkId, bookmarks.id))
      .where(where),
    db
      .select({ unsorted: count() })
      .from(bookmarks)
      .leftJoin(markdownPosts, eq(markdownPosts.bookmarkId, bookmarks.id))
      .where(and(isNull(bookmarks.deletedAt), isNull(bookmarks.categoryId), isNull(markdownPosts.id))),
  ]);

  return { rows: rows as LibraryRow[], total: Number(total), unsorted: Number(unsorted) };
}

export async function getRecycleBin() {
  const rows = await libraryQuery()
    .where(isNotNull(bookmarks.deletedAt))
    .orderBy(desc(bookmarks.deletedAt))
    .limit(200);
  return rows as LibraryRow[];
}

export async function getPendingSubmissions() {
  return db
    .select()
    .from(submissions)
    .where(eq(submissions.status, "pending"))
    .orderBy(desc(submissions.createdAt))
    .limit(100);
}

export async function getDashboardCounts() {
  const [[{ pending }], [{ trashed }]] = await Promise.all([
    db.select({ pending: count() }).from(submissions).where(eq(submissions.status, "pending")),
    db.select({ trashed: count() }).from(bookmarks).where(isNotNull(bookmarks.deletedAt)),
  ]);
  return { pending: Number(pending), trashed: Number(trashed) };
}
