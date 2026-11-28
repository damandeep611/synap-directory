import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/viewer";
import { getTaxonomyData, type CategoryScope } from "@/lib/queries/taxonomy";
import { TaxonomyView } from "@/components/admin/TaxonomyView";

export const metadata: Metadata = {
  title: "Taxonomy",
};

type SearchParams = Promise<{
  tab?: string;
  scope?: string;
  category?: string;
}>;

export default async function TaxonomyPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  try {
    await requireAdmin();
  } catch {
    redirect("/login?next=/taxonomy");
  }

  const sp = await searchParams;
  const initialTab =
    sp.tab === "kinds" || sp.tab === "tags" ? sp.tab : "categories";
  const initialScope: CategoryScope =
    sp.scope === "prompts" ? "prompts" : "library";
  const initialCategoryId = sp.category ?? null;

  const data = await getTaxonomyData();

  return (
    <TaxonomyView
      data={data}
      initialTab={initialTab}
      initialScope={initialScope}
      initialCategoryId={initialCategoryId}
    />
  );
}
