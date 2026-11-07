import Link from "next/link";
import CopyButton from "./CopyButton";
import type { PromptDTO } from "@/lib/types";

/** Prompt preview card: same border/radius/type scale as the rest of the site. Full text lives on /md/[id]. */
export default function PromptCard({ prompt }: { prompt: PromptDTO }) {
  return (
    <article className="group relative flex flex-col rounded-xl border border-white/10 bg-surface p-5 transition-colors hover:border-white/20">
      <div className="mb-1 flex items-start justify-between gap-3">
        <h3 className="text-[15px] font-semibold leading-snug text-white">
          <Link href={`/md/${prompt.id}`} className="after:absolute after:inset-0 after:content-['']">
            {prompt.title}
          </Link>
        </h3>
        <div className="relative z-10">
          <CopyButton text={prompt.content} />
        </div>
      </div>
      <p className="mb-4 line-clamp-1 text-[13px] text-zinc-500">{prompt.description}</p>
      <pre className="line-clamp-6 whitespace-pre-wrap break-words font-mono text-[12px] leading-relaxed text-zinc-400">
        {prompt.content}
      </pre>
    </article>
  );
}
