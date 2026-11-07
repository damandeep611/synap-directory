import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import CopyButton from "@/components/CopyButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { getPrompt } from "@/server/queries/public";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const post = await getPrompt(id);
  return { title: post?.title ?? "Not found", description: post?.description };
}

export default async function PromptPage({ params }: Props) {
  const { id } = await params;
  const post = await getPrompt(id);
  if (!post) notFound();

  return (
    <div className="min-h-full pb-24">
      <div className="px-4 pt-6 sm:px-6">
        <Link href="/prompts" className="inline-flex items-center gap-1.5 text-[13px] text-zinc-500 transition-colors hover:text-white">
          <ArrowLeft className="size-3.5" aria-hidden /> Prompt Base
        </Link>
      </div>
      <PageHeader
        title={post.title}
        description={post.description}
        eyebrow={new Date(post.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
        actions={<CopyButton text={post.content} withLabel />}
        className="pt-4"
      />
      <div className="px-4 sm:px-6">
        <article className="max-w-3xl rounded-xl border border-white/10 bg-surface p-5 sm:p-6">
          <pre className="whitespace-pre-wrap break-words font-mono text-[13px] leading-relaxed text-zinc-300">{post.content}</pre>
        </article>
      </div>
    </div>
  );
}
