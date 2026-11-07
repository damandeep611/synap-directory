"use client";

import { useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { deleteBookmarkForever, emptyRecycleBin, restoreBookmark } from "@/actions/bookmarks";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import type { LibraryRow } from "@/server/queries/admin";
import { useRunAction } from "./useRunAction";

const KIND_LABEL = { tool: "Tool", article: "Article", post: "Prompt" } as const;

export default function RecycleBinPanel({ items }: { items: LibraryRow[] }) {
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const { pending, run } = useRunAction();

  if (items.length === 0) {
    return <EmptyState icon={<Trash2 className="size-5" />} title="Recycle bin is empty" description="Deleted resources stay here until you restore them or delete them forever." />;
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold">Recycle bin</h2>
          <p className="text-[13px] text-zinc-500">
            Restored items come back in their old category, or under Unsorted if that category was deleted.
          </p>
        </div>
        <Button variant="danger" size="sm" onClick={() => setConfirmEmpty(true)}>
          <Trash2 className="size-3.5" aria-hidden /> Empty bin
        </Button>
      </div>

      <ul className="divide-y divide-white/[0.06] rounded-xl border border-white/10 bg-surface">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <Badge>{KIND_LABEL[item.kind]}</Badge>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium">{item.title}</p>
              <p className="text-[12px] text-zinc-500">
                {item.categoryName ?? "Unsorted"} · deleted{" "}
                {item.deletedAt ? new Date(item.deletedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : ""}
              </p>
            </div>
            <Button size="sm" disabled={pending} onClick={() => run(() => restoreBookmark(item.id), "Restored")}>
              <RotateCcw className="size-3.5" aria-hidden /> Restore
            </Button>
            <Button size="sm" variant="danger" disabled={pending} onClick={() => run(() => deleteBookmarkForever(item.id), "Deleted forever")}>
              Delete forever
            </Button>
          </li>
        ))}
      </ul>

      <Modal
        open={confirmEmpty}
        onClose={() => setConfirmEmpty(false)}
        title="Empty the recycle bin?"
        footer={
          <>
            <Button onClick={() => setConfirmEmpty(false)}>Cancel</Button>
            <Button
              variant="danger"
              loading={pending}
              onClick={() =>
                run(() => emptyRecycleBin(), undefined, (n) => {
                  setConfirmEmpty(false);
                  toast.success(`Deleted ${n} items forever`);
                })
              }
            >
              Delete {items.length} forever
            </Button>
          </>
        }
      >
        This permanently deletes every item in the bin. It can&apos;t be undone.
      </Modal>
    </section>
  );
}
