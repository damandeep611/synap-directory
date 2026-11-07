"use server";

import { createHash, randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { and, count, eq, gt } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/drizzle";
import { submissions } from "@/db/schema/content";
import { env } from "@/server/env";
import { getAdminSession, UNAUTHORIZED } from "@/server/guard";
import { revalidateSite } from "@/server/revalidate";
import { findExistingLink } from "@/server/bookmark-helpers";
import { insertLink } from "@/server/links";
import { insertPost } from "@/server/posts";
import { submissionSchema, type SubmissionInput } from "@/lib/submission-schema";
import { duplicateKey } from "@/lib/url";
import type { ActionResult } from "@/lib/types";

const MAX_PER_HOUR_PER_IP = 5;
const MAX_PENDING_TOTAL = 500;

async function clientIpHash(): Promise<string> {
  const h = await headers();
  const ip =
    h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "unknown";
  // Store only a salted hash, never the raw IP.
  return createHash("sha256").update(`${env.BETTER_AUTH_SECRET}:${ip}`).digest("hex");
}

/** PUBLIC: anyone can submit a link or a prompt. It waits in the admin review queue. */
export async function submitResource(input: SubmissionInput): Promise<ActionResult> {
  const parsed = submissionSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };
  const data = parsed.data;

  const ipHash = await clientIpHash();
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);

  const [[{ recent }], [{ pending }]] = await Promise.all([
    db
      .select({ recent: count() })
      .from(submissions)
      .where(and(eq(submissions.ipHash, ipHash), gt(submissions.createdAt, hourAgo))),
    db.select({ pending: count() }).from(submissions).where(eq(submissions.status, "pending")),
  ]);
  if (Number(recent) >= MAX_PER_HOUR_PER_IP) {
    return { success: false, error: "Too many submissions. Please try again in an hour." };
  }
  if (Number(pending) >= MAX_PENDING_TOTAL) {
    return { success: false, error: "The review queue is full right now. Please try again later." };
  }

  if (data.kind === "link") {
    const url = duplicateKey(data.url);
    if (await findExistingLink(url)) return { success: false, error: "That link is already in the directory." };
    const [alreadyQueued] = await db
      .select({ id: submissions.id })
      .from(submissions)
      .where(and(eq(submissions.url, url), eq(submissions.status, "pending")))
      .limit(1);
    if (alreadyQueued) return { success: false, error: "That link has already been submitted and is waiting for review." };
  }

  try {
    await db.insert(submissions).values({
      id: randomUUID(),
      kind: data.kind,
      url: data.kind === "link" ? duplicateKey(data.url) : null,
      title: data.title,
      description: data.description || null,
      content: data.kind === "prompt" ? data.content : null,
      contact: data.contact || null,
      ipHash,
    });
  } catch (error) {
    console.error("submitResource failed:", error);
    return { success: false, error: "Something went wrong. Please try again." };
  }

  return { success: true, data: null };
}

// ---------- Admin review ----------

const approveSchema = z.object({
  id: z.string().min(1).max(64),
  categoryId: z.string().min(1).max(64).optional(),
  linkKind: z.enum(["tool", "article"]).optional(),
});

export async function approveSubmission(input: z.infer<typeof approveSchema>): Promise<ActionResult> {
  if (!(await getAdminSession())) return UNAUTHORIZED;
  const parsed = approveSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Invalid input" };

  const [sub] = await db.select().from(submissions).where(eq(submissions.id, parsed.data.id)).limit(1);
  if (!sub || sub.status !== "pending") return { success: false, error: "Submission not found" };

  if (sub.kind === "link") {
    if (!sub.url) return { success: false, error: "Submission has no URL" };
    if (!parsed.data.categoryId) return { success: false, error: "Pick a category first" };
    const result = await insertLink({
      url: sub.url,
      kind: parsed.data.linkKind ?? "tool",
      categoryId: parsed.data.categoryId,
      title: sub.title,
      description: sub.description ?? "",
    });
    if (!result.ok) return { success: false, error: result.error };
  } else {
    if (!sub.content || !sub.description) return { success: false, error: "Submission is incomplete" };
    await insertPost({ title: sub.title, description: sub.description, content: sub.content });
  }

  await db
    .update(submissions)
    .set({ status: "approved", reviewedAt: new Date() })
    .where(eq(submissions.id, sub.id));

  revalidateSite();
  return { success: true, data: null };
}

export async function rejectSubmission(id: string): Promise<ActionResult> {
  if (!(await getAdminSession())) return UNAUTHORIZED;
  const parsed = z.string().min(1).max(64).safeParse(id);
  if (!parsed.success) return { success: false, error: "Invalid input" };

  await db
    .update(submissions)
    .set({ status: "rejected", reviewedAt: new Date() })
    .where(and(eq(submissions.id, parsed.data), eq(submissions.status, "pending")));

  revalidateSite();
  return { success: true, data: null };
}
