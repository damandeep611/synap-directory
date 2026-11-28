import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ManageView, type ManageTabView } from "@/components/admin/ManageView";
import { getManageData } from "@/lib/queries/manage";
import { requireAdmin } from "@/lib/viewer";

export const metadata: Metadata = {
  title: "Manage bookmarks",
};

type ManagePageProps = {
  searchParams: Promise<{ view?: string }>;
};

export default async function ManagePage({ searchParams }: ManagePageProps) {
  try {
    await requireAdmin();
  } catch {
    redirect("/login?next=/manage");
  }

  const [{ view }, data] = await Promise.all([searchParams, getManageData()]);
  const initialView: ManageTabView =
    view === "attention" || view === "recent" || view === "suggestions"
      ? view
      : "all";

  return <ManageView data={data} initialView={initialView} />;
}
