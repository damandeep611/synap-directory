import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/viewer";

export const metadata: Metadata = {
  title: "Taxonomy",
};

export default async function TaxonomyPage() {
  try {
    await requireAdmin();
  } catch {
    redirect("/login?next=/taxonomy");
  }

  return (
    <div className="p-6 md:p-8">
      <h1 className="text-[24px] font-semibold tracking-[-0.02em]">
        Taxonomy
      </h1>
      <p className="mt-1 text-[var(--text-3)]">
        Built in Phase 7.
      </p>
    </div>
  );
}
