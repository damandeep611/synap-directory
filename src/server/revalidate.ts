import "server-only";
import { revalidatePath } from "next/cache";

/**
 * Every page shares the root layout (sidebar counts), so any content change
 * refreshes the whole site cache. Cheap for a small directory and never stale.
 */
export function revalidateSite() {
  revalidatePath("/", "layout");
}
