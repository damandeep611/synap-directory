import { HomeSearch } from "@/components/search/HomeSearch";
import { getHomeData } from "@/lib/queries/home";
import { hybridSearch } from "@/lib/search";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

type HomePageProps = {
  searchParams: Promise<{ q?: string; scope?: string }>;
};

export default async function HomePage({ searchParams }: HomePageProps) {
  const [{ q = "", scope = "" }, viewer] = await Promise.all([
    searchParams,
    getViewer(),
  ]);

  const trimmedQuery = q.trim();
  const [homeData, initialResult] = await Promise.all([
    getHomeData(viewer),
    trimmedQuery
      ? hybridSearch(viewer, trimmedQuery, {
          limit: 10,
          scope: scope.trim() || undefined,
        })
      : Promise.resolve(null),
  ]);

  return (
    <HomeSearch
      data={homeData}
      initialQuery={q}
      initialScope={scope}
      initialResult={initialResult}
      isAdmin={viewer.isAdmin}
      canSeePro={viewer.canSeePro}
    />
  );
}
