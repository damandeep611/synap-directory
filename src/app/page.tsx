import Link from "next/link";
import { ArrowRight } from "lucide-react";
import CategoryTabs from "@/components/CategoryTabs";
import ResourceCard from "@/components/ResourceCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { getExploreFeed, getSidebarData } from "@/server/queries/public";

export default async function Home() {
  // Both run in parallel; getSidebarData is shared (React.cache) with the layout's sidebar.
  const [{ sections, total }, feed] = await Promise.all([getSidebarData(), getExploreFeed()]);
  const allCategories = sections.flatMap((s) => s.categories);

  return (
    <div className="min-h-full pb-24">
      <CategoryTabs categories={allCategories.map((c) => ({ name: c.name, slug: c.slug }))} />
      <PageHeader title="Explore" description={`${total.toLocaleString()} curated resources across ${allCategories.length} categories.`} />

      <div className="space-y-14 px-4 sm:px-6">
        {sections.map((section) =>
          section.categories.map((category) => {
            const items = feed.get(category.id) ?? [];
            return (
              <section key={category.id} aria-labelledby={`cat-${category.id}`} className="space-y-5">
                <div className="flex items-end justify-between gap-4">
                  <Link href={`/${category.slug}`} className="group flex items-center gap-2">
                    <h2 id={`cat-${category.id}`} className="text-xl font-semibold text-white transition-colors group-hover:text-zinc-300">
                      {category.name}
                    </h2>
                    <ArrowRight aria-hidden className="size-4 -translate-x-1 text-zinc-600 opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100" />
                  </Link>
                  {items.length > 0 && (
                    <Link
                      href={`/${category.slug}`}
                      className="flex shrink-0 items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-500 transition-colors hover:text-zinc-300"
                    >
                      See all {category.count} <ArrowRight className="size-3" aria-hidden />
                    </Link>
                  )}
                </div>

                {items.length > 0 ? (
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                    {items.map((item) => (
                      <ResourceCard key={item.id} resource={item} />
                    ))}
                  </div>
                ) : (
                  <EmptyState title="No resources yet" className="py-8" />
                )}
              </section>
            );
          }),
        )}

        {sections.length === 0 && <EmptyState title="Nothing here yet" description="Create a section and category from the admin dashboard." />}
      </div>
    </div>
  );
}
