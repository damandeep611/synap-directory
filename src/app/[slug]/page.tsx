import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ResourceFeed from "@/components/ResourceFeed";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { getCategoryPage } from "@/server/queries/public";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCategoryPage(slug);
  return { title: data?.category.name ?? "Not found" };
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  const data = await getCategoryPage(slug);
  if (!data) notFound();

  const { category, resources, tags } = data;

  return (
    <div className="min-h-full pb-24">
      <PageHeader
        eyebrow={category.section?.title}
        title={category.name}
        description={`${resources.length.toLocaleString()} ${resources.length === 1 ? "resource" : "resources"}`}
      />
      <div className="px-4 sm:px-6">
        {resources.length === 0 ? (
          <EmptyState title="No resources yet" description="This category is waiting for its first link." />
        ) : (
          <ResourceFeed resources={resources} availableTags={tags} />
        )}
      </div>
    </div>
  );
}
