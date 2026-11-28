import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { sql } from "drizzle-orm";
import { db } from "@/db/drizzle";

export async function getClientIpHash(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  const ip =
    (forwarded ? forwarded.split(",")[0]?.trim() : null) ||
    h.get("x-real-ip")?.trim() ||
    "unknown";

  const secret = process.env.BETTER_AUTH_SECRET ?? "";
  return createHash("sha256")
    .update(ip + secret)
    .digest("hex")
    .slice(0, 32);
}

export async function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<{ ok: boolean }> {
  const result = await db.execute<{ count: number }>(sql`
    INSERT INTO rate_limits (key, count, window_start)
    VALUES (${key}, 1, now())
    ON CONFLICT (key) DO UPDATE SET
      count = CASE
        WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
        THEN 1
        ELSE rate_limits.count + 1
      END,
      window_start = CASE
        WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
        THEN now()
        ELSE rate_limits.window_start
      END
    RETURNING count;
  `);

  const count = Number(result.rows[0]?.count ?? 1);
  return { ok: count <= limit };
}
