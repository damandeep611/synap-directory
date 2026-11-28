"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/drizzle";
import { bookmarks, suggestions } from "@/db/schema/content";
import { getClientIpHash, rateLimit } from "@/lib/rate-limit";
import { requireAdmin } from "@/lib/viewer";

const createSuggestionSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, "URL is required")
    .refine((val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    }, "Please enter a valid http or https URL"),
  note: z
    .string()
    .trim()
    .max(500, "Note must be 500 characters or fewer")
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  email: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || z.string().email().safeParse(val).success,
      "Please enter a valid email address"
    )
    .transform((val) => (val && val.length > 0 ? val : null)),
  website: z.string().optional(),
});

export type CreateSuggestionInput = {
  url: string;
  note?: string;
  email?: string;
  website?: string;
};

export type CreateSuggestionResult =
  | { ok: true; status: "submitted" }
  | { ok: true; status: "already_exists"; message: string }
  | { ok: false; error: string };

export async function createSuggestion(
  input: CreateSuggestionInput
): Promise<CreateSuggestionResult> {
  // Honeypot: silently pretend success and do nothing
  if (input.website && input.website.trim().length > 0) {
    return { ok: true, status: "submitted" };
  }

  const parsed = createSuggestionSchema.safeParse(input);
  if (!parsed.success) {
    const firstError =
      parsed.error.issues[0]?.message ?? "Please check your input.";
    return { ok: false, error: firstError };
  }

  const ipHash = await getClientIpHash();
  const { ok } = await rateLimit(`suggest:${ipHash}`, 5, 3600);
  if (!ok) {
    return {
      ok: false,
      error: "You've sent a few suggestions already — please try again in an hour.",
    };
  }

  const normalizedUrl = parsed.data.url;
  const altUrl = normalizedUrl.endsWith("/")
    ? normalizedUrl.slice(0, -1)
    : `${normalizedUrl}/`;

  const [existing] = await db
    .select({ id: bookmarks.id })
    .from(bookmarks)
    .where(eq(bookmarks.url, normalizedUrl))
    .limit(1);

  const existingAlt = existing
    ? existing
    : (
        await db
          .select({ id: bookmarks.id })
          .from(bookmarks)
          .where(eq(bookmarks.url, altUrl))
          .limit(1)
      )[0];

  if (existingAlt) {
    return {
      ok: true,
      status: "already_exists",
      message: "Already in devbin — thanks!",
    };
  }

  await db.insert(suggestions).values({
    url: normalizedUrl,
    note: parsed.data.note,
    email: parsed.data.email,
    status: "pending",
    ipHash,
  });

  revalidatePath("/manage");

  return { ok: true, status: "submitted" };
}

export async function approveSuggestion(id: string): Promise<void> {
  await requireAdmin();

  await db
    .update(suggestions)
    .set({
      status: "approved",
      reviewedAt: new Date(),
    })
    .where(eq(suggestions.id, id));

  revalidatePath("/manage");
}

export async function rejectSuggestion(id: string): Promise<void> {
  await requireAdmin();

  await db
    .update(suggestions)
    .set({
      status: "rejected",
      reviewedAt: new Date(),
    })
    .where(eq(suggestions.id, id));

  revalidatePath("/manage");
}
