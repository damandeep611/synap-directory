import type { Metadata } from "next";
import { PromptsView } from "@/components/prompts/PromptsView";
import { listPromptGroups, listPrompts } from "@/lib/queries/prompts";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = {
  title: "Prompts — devbin",
};

export default async function PromptsPage() {
  const viewer = await getViewer();
  const [prompts, groups] = await Promise.all([
    listPrompts(viewer),
    listPromptGroups(),
  ]);

  return (
    <PromptsView
      prompts={prompts}
      groups={groups}
      isAdmin={viewer.isAdmin}
    />
  );
}
