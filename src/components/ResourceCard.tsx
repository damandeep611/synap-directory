import Image from "next/image";
import { BookOpen } from "lucide-react";
import { isCloudinaryUrl, isHttpUrl } from "@/lib/url";
import type { ResourceDTO } from "@/lib/types";

const GRADIENTS = [
  "from-zinc-800 to-zinc-900",
  "from-zinc-800 via-zinc-900 to-neutral-900",
  "from-neutral-800 to-zinc-900",
  "from-stone-800 to-zinc-900",
];

/** The single card for links, tools and articles. Articles get a small badge, same shell. */
export default function ResourceCard({ resource }: { resource: Pick<ResourceDTO, "title" | "description" | "url" | "imageUrl" | "kind"> }) {
  const { title, description, url, imageUrl, kind } = resource;
  const gradient = GRADIENTS[[...title].reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % GRADIENTS.length];
  const href = isHttpUrl(url) ? url : "#";

  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="group flex w-full flex-col">
      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-surface-raised transition-all duration-300 group-hover:ring-1 group-hover:ring-white/10">
        {isCloudinaryUrl(imageUrl) ? (
          <Image
            src={imageUrl}
            alt=""
            fill
            sizes="(min-width: 1536px) 25vw, (min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${gradient}`}>
            <span className="select-none text-4xl font-bold tracking-tight text-white/20" aria-hidden>
              {title.charAt(0).toUpperCase()}
            </span>
          </div>
        )}
        {kind === "article" && (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md border border-white/10 bg-black/70 px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wider text-zinc-300 backdrop-blur">
            <BookOpen className="size-3" aria-hidden /> Article
          </span>
        )}
      </div>

      <div className="flex flex-col gap-1 px-0.5 pt-3">
        <h3 className="line-clamp-1 text-[15px] font-semibold leading-snug text-white transition-colors group-hover:text-zinc-300">
          {title}
        </h3>
        {description && <p className="line-clamp-2 text-[13px] leading-relaxed text-zinc-500">{description}</p>}
      </div>
    </a>
  );
}
