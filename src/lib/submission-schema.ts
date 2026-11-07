import { z } from "zod";
import { httpUrlSchema } from "./url";

/** Remove control characters (keeps \n and \t) so pasted junk can't break layouts or logs. */
export function cleanText(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, "").trim();
}

const text = (max: number, label: string) =>
  z
    .string()
    .transform(cleanText)
    .pipe(z.string().min(1, `${label} is required`).max(max, `${label} must be under ${max} characters`));

const optionalText = (max: number, label: string) =>
  z
    .string()
    .optional()
    .transform((v) => (v ? cleanText(v) : ""))
    .pipe(z.string().max(max, `${label} must be under ${max} characters`));

const common = {
  contact: optionalText(120, "Contact"),
  // Honeypot: hidden from humans, bots fill it in.
  website: z.string().max(0, "Invalid submission").optional().default(""),
};

export const submissionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("link"),
    url: httpUrlSchema,
    title: text(120, "Title"),
    description: optionalText(500, "Description"),
    ...common,
  }),
  z.object({
    kind: z.literal("prompt"),
    title: text(120, "Title"),
    description: text(300, "Description"),
    content: text(20_000, "Content"),
    ...common,
  }),
]);

export type SubmissionInput = z.input<typeof submissionSchema>;
