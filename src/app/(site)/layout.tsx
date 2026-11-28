import { getViewer } from "@/lib/viewer";
import { getSidebarData } from "@/lib/queries/sidebar";
import { AppShell } from "@/components/shell/AppShell";

export default async function SiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const viewer = await getViewer();
  const sidebarData = await getSidebarData(viewer);

  return (
    <AppShell viewer={viewer} sidebarData={sidebarData}>
      {children}
    </AppShell>
  );
}
