"use server";

import { getAdminSession, UNAUTHORIZED } from "@/server/guard";
import { revalidateSite } from "@/server/revalidate";
import { insertPost, promptSchema, type PromptInput } from "@/server/posts";
import type { ActionResult } from "@/lib/types";

/** Creates a prompt/markdown post. Posts have no category: they live only on /prompts. */
export async function createMarkdownPost(input: PromptInput): Promise<ActionResult<{ id: string }>> {
  if (!(await getAdminSession())) return UNAUTHORIZED;
  const parsed = promptSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };

  try {
    const id = await insertPost(parsed.data);
    revalidateSite();
    return { success: true, data: { id } };
  } catch (error) {
    console.error("createMarkdownPost failed:", error);
    return { success: false, error: "Failed to create post" };
  }
}
