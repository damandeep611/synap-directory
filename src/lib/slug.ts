export function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\w-]+/g, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Category pages live at `/<slug>`, so a category may not take the name of a
 * real route (it would be shadowed and unreachable).
 */
export const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "prompts",
  "submit",
  "md",
  "_next",
  "favicon.ico",
  "robots.txt",
  "sitemap.xml",
]);

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug);
}
