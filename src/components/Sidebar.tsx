import SidebarClient from "./SidebarClient";
import { getSidebarData } from "@/server/queries/public";
import type { SectionDTO } from "@/lib/types";

/**
 * The sidebar lives in the root layout: if the DB is unreachable, show the static
 * navigation instead of crashing every page. The page itself shows the error.
 */
async function loadSidebar(): Promise<{ sections: SectionDTO[]; total: number }> {
  try {
    return await getSidebarData();
  } catch (error) {
    console.error("Sidebar data unavailable:", error instanceof Error ? error.message : error);
    return { sections: [], total: 0 };
  }
}

export default async function Sidebar() {
  const { sections, total } = await loadSidebar();
  return <SidebarClient sections={sections} totalCount={total} />;
}
