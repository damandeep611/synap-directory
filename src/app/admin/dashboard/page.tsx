import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FolderTree, Inbox, LayoutGrid, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { pillClass } from "@/components/ui/Pill";
import { getAdminSession } from "@/server/guard";
import { getSidebarData } from "@/server/queries/public";
import {
  LIBRARY_PAGE_SIZE,
  getDashboardCounts,
  getLibraryPage,
  getPendingSubmissions,
  getRecycleBin,
  type LibraryFilter,
} from "@/server/queries/admin";
import AddResourcePanel from "./_components/AddResourcePanel";
import LibraryTable from "./_components/LibraryTable";
import LogoutButton from "./_components/LogoutButton";
import RecycleBinPanel from "./_components/RecycleBinPanel";
import StructurePanel from "./_components/StructurePanel";
import SubmissionsPanel from "./_components/SubmissionsPanel";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };

const TABS = ["resources", "structure", "submissions", "bin"] as const;
type Tab = (typeof TABS)[number];

type Props = { searchParams: Promise<{ tab?: string; page?: string; filter?: string }> };

export default async function DashboardPage({ searchParams }: Props) {
  // Real gate: role is checked on the server before anything renders.
  const session = await getAdminSession();
  if (!session) redirect("/admin");

  const params = await searchParams;
  const tab: Tab = TABS.includes(params.tab as Tab) ? (params.tab as Tab) : "resources";
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const filter: LibraryFilter = params.filter === "unsorted" ? "unsorted" : "all";

  const [{ sections }, counts] = await Promise.all([getSidebarData(), getDashboardCounts()]);

  const tabs: { id: Tab; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: "resources", label: "Resources", icon: <LayoutGrid className="size-3.5" aria-hidden /> },
    { id: "structure", label: "Structure", icon: <FolderTree className="size-3.5" aria-hidden /> },
    { id: "submissions", label: "Submissions", icon: <Inbox className="size-3.5" aria-hidden />, count: counts.pending },
    { id: "bin", label: "Recycle bin", icon: <Trash2 className="size-3.5" aria-hidden />, count: counts.trashed },
  ];

  return (
    <div className="min-h-full pb-24">
      <PageHeader eyebrow={`Signed in as ${session.user.email}`} title="Dashboard" actions={<LogoutButton />} />

      <div className="space-y-6 px-4 sm:px-6">
        <nav aria-label="Dashboard sections" className="no-scrollbar flex gap-2 overflow-x-auto">
          {tabs.map((t) => (
            <Link
              key={t.id}
              href={`/admin/dashboard?tab=${t.id}`}
              aria-current={tab === t.id ? "page" : undefined}
              className={pillClass(tab === t.id)}
            >
              {t.icon} {t.label}
              {!!t.count && <span className="tabular-nums opacity-70">{t.count}</span>}
            </Link>
          ))}
        </nav>

        {tab === "resources" && (
          <>
            <AddResourcePanel sections={sections} />
            <LibraryTable
              {...(await getLibraryPage(page, filter))}
              page={page}
              pageSize={LIBRARY_PAGE_SIZE}
              filter={filter}
              sections={sections}
            />
          </>
        )}
        {tab === "structure" && <StructurePanel sections={sections} />}
        {tab === "submissions" && <SubmissionsPanel items={await getPendingSubmissions()} sections={sections} />}
        {tab === "bin" && <RecycleBinPanel items={await getRecycleBin()} />}
      </div>
    </div>
  );
}
