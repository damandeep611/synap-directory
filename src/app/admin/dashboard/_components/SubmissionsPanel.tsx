"use client";

import { useState } from "react";
import { Check, ExternalLink, Inbox, X } from "lucide-react";
import { approveSubmission, rejectSubmission } from "@/actions/submissions";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PillButton } from "@/components/ui/Pill";
import { isHttpUrl } from "@/lib/url";
import type { SectionDTO } from "@/lib/types";
import CategorySelect from "./CategorySelect";
import { useRunAction } from "./useRunAction";

export interface SubmissionItem {
  id: string;
  kind: string;
  url: string | null;
  title: string;
  description: string | null;
  content: string | null;
  contact: string | null;
  createdAt: Date;
}

export default function SubmissionsPanel({ items, sections }: { items: SubmissionItem[]; sections: SectionDTO[] }) {
  if (items.length === 0) {
    return <EmptyState icon={<Inbox className="size-5" />} title="No pending submissions" description="New public submissions show up here for review." />;
  }
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <SubmissionRow key={item.id} item={item} sections={sections} />
      ))}
    </ul>
  );
}

function SubmissionRow({ item, sections }: { item: SubmissionItem; sections: SectionDTO[] }) {
  const [categoryId, setCategoryId] = useState("");
  const [linkKind, setLinkKind] = useState<"tool" | "article">("tool");
  const { pending, run } = useRunAction();
  const isLink = item.kind === "link";

  return (
    <li className="rounded-xl border border-white/10 bg-surface p-4">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Badge tone="accent">{isLink ? "Link" : "Prompt"}</Badge>
        <span className="text-[12px] text-zinc-500">
          {new Date(item.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
        </span>
        {item.contact && <span className="text-[12px] text-zinc-500">· from {item.contact}</span>}
      </div>

      <h3 className="text-[15px] font-semibold">{item.title}</h3>
      {item.url && isHttpUrl(item.url) && (
        <a href={item.url} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 flex items-center gap-1.5 text-[12px] text-zinc-400 hover:text-white">
          <ExternalLink className="size-3" aria-hidden /> <span className="truncate">{item.url}</span>
        </a>
      )}
      {item.description && <p className="mt-2 text-[13px] text-zinc-400">{item.description}</p>}
      {item.content && (
        <pre className="custom-scrollbar mt-3 max-h-48 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-white/[0.06] bg-black/40 p-3 font-mono text-[12px] text-zinc-400">
          {item.content}
        </pre>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {isLink && (
          <>
            <div className="w-52">
              <CategorySelect sections={sections} value={categoryId} onChange={setCategoryId} className="py-1.5 text-[12px]" />
            </div>
            <PillButton compact active={linkKind === "tool"} onClick={() => setLinkKind("tool")}>
              Tool
            </PillButton>
            <PillButton compact active={linkKind === "article"} onClick={() => setLinkKind("article")}>
              Article
            </PillButton>
          </>
        )}
        <div className="ml-auto flex gap-2">
          <Button size="sm" variant="danger" disabled={pending} onClick={() => run(() => rejectSubmission(item.id), "Rejected")}>
            <X className="size-3.5" aria-hidden /> Reject
          </Button>
          <Button
            size="sm"
            variant="primary"
            loading={pending}
            disabled={isLink && !categoryId}
            onClick={() => run(() => approveSubmission({ id: item.id, categoryId: categoryId || undefined, linkKind }), "Approved and published")}
          >
            <Check className="size-3.5" aria-hidden /> Approve
          </Button>
        </div>
      </div>
    </li>
  );
}
