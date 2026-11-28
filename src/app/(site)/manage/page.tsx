import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/viewer";

export const metadata: Metadata = {
  title: "Manage bookmarks",
};

export default async function ManagePage() {
  try {
    await requireAdmin();
  } catch {
    redirect("/login?next=/manage");
  }

  return (
    <div className="p-6 md:p-8">
      <h1 className="text-[24px] font-semibold tracking-[-0.02em]">
        Manage bookmarks
      </h1>
      <p className="mt-1 text-[var(--text-3)]">
        Built in Phase 8.
      </p>
    </div>
  );
}
