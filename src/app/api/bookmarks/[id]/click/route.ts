import { eq, sql } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { bookmarks } from "@/db/schema/content";
import { getClientIpHash, rateLimit } from "@/lib/rate-limit";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!id) {
      return new Response(null, { status: 204 });
    }

    const ipHash = await getClientIpHash();
    const { ok } = await rateLimit(`click:${ipHash}`, 60, 60);
    if (ok) {
      await db
        .update(bookmarks)
        .set({ clickCount: sql`${bookmarks.clickCount} + 1` })
        .where(eq(bookmarks.id, id));
    }
  } catch {
    // Never fail click beacon
  }
  return new Response(null, { status: 204 });
}
