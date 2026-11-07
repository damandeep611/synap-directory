import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/db/drizzle";
import { bookmarks, markdownPosts } from "@/db/schema/content";
import { getResourceTypeId } from "./bookmark-helpers";

export const promptSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().min(1, "Description is required").max(500),
  content: z.string().trim().min(1, "Content is required").max(50_000),
});

export type PromptInput = z.infer<typeof promptSchema>;

/** Inserts a prompt (bookmark + markdown_posts row) in one transaction. Callers must check auth. */
export async function insertPost(data: PromptInput): Promise<string> {
  const resourceTypeId = await getResourceTypeId("post");
  const bookmarkId = randomUUID();
  await db.batch([
    db.insert(bookmarks).values({ id: bookmarkId, resourceTypeId, categoryId: null }),
    db.insert(markdownPosts).values({ id: randomUUID(), bookmarkId, ...data }),
  ]);
  return bookmarkId;
}
