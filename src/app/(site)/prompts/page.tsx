import type { Metadata } from "next";
import { PromptsView } from "@/components/prompts/PromptsView";
import { listPromptGroups, listPrompts } from "@/lib/queries/prompts";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = {
  title: "Prompts",
  description: "Reusable developer prompts with fill-in-the-blanks variables.",
};

type PromptsPageProps = {
  searchParams: Promise<{ p?: string }>;
};

export default async function PromptsPage({ searchParams }: PromptsPageProps) {
  const viewer = await getViewer();
  const [{ p }, prompts, groups] = await Promise.all([
    searchParams,
    listPrompts(viewer),
    listPromptGroups(),
  ]);

  return (
    <PromptsView
      prompts={prompts}
      groups={groups}
      isAdmin={viewer.isAdmin}
      initialPromptId={p ?? null}
    />
  );
}
