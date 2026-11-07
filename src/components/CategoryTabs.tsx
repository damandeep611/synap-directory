import { PillLink } from "@/components/ui/Pill";

/** Sticky horizontal category tabs on the home page. Server component; "All" is the home page itself. */
export default function CategoryTabs({ categories }: { categories: { name: string; slug: string }[] }) {
  return (
    <div className="sticky top-0 z-30 border-b border-white/[0.06] bg-black/80 backdrop-blur-xl">
      <nav aria-label="Categories" className="no-scrollbar flex items-center gap-2 overflow-x-auto px-4 py-2.5 sm:px-6">
        <PillLink href="/" active compact>
          All
        </PillLink>
        {categories.map((cat) => (
          <PillLink key={cat.slug} href={`/${cat.slug}`} active={false} compact>
            {cat.name}
          </PillLink>
        ))}
      </nav>
    </div>
  );
}
