import { getViewer } from "@/lib/viewer";
import { getQuickAddData } from "@/lib/queries/quick-add";
import { getSidebarData } from "@/lib/queries/sidebar";
import { AppShell } from "@/components/shell/AppShell";

export default async function SiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const viewer = await getViewer();
  const [sidebarData, quickAddData] = await Promise.all([
    getSidebarData(viewer),
    viewer.isAdmin ? getQuickAddData() : Promise.resolve(null),
  ]);

  return (
    <AppShell
      viewer={viewer}
      sidebarData={sidebarData}
      quickAddData={quickAddData}
    >
      {children}
    </AppShell>
  );
}
