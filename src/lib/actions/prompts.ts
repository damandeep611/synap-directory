"use server";

import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/drizzle";
import { bookmarks } from "@/db/schema/content";
import { getClientIpHash, rateLimit } from "@/lib/rate-limit";

const idSchema = z.string().min(1);

export async function recordCopy(id: string): Promise<void> {
  try {
    const validId = idSchema.parse(id);
    const ipHash = await getClientIpHash();
    const { ok } = await rateLimit(`copy:${ipHash}`, 60, 60);
    if (!ok) return;

    await db
      .update(bookmarks)
      .set({ copyCount: sql`${bookmarks.copyCount} + 1` })
      .where(eq(bookmarks.id, validId));
  } catch {
    // Never fail user clipboard copy on telemetry error
  }
}
