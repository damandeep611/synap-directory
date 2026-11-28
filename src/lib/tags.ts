/**
 * Normalises a tag name into a canonical slug/label:
 * lowercase, trim, spaces/underscores/slashes -> '-',
 * strip characters other than a-z0-9.-, collapse repeated '-'.
 */
export function normaliseTag(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[\s_/]+/g, "-")
    .replace(/[^a-z0-9.-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}
