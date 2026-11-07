"use client";

import { Trash2 } from "lucide-react";
import { moveBookmark, trashBookmark } from "@/actions/bookmarks";
import { IconButton } from "@/components/ui/Button";
import type { SectionDTO } from "@/lib/types";
import CategorySelect from "./CategorySelect";
import { useRunAction } from "./useRunAction";

export default function LibraryRowActions({
  bookmarkId,
  categoryId,
  isPost,
  title,
  sections,
}: {
  bookmarkId: string;
  categoryId: string | null;
  isPost: boolean;
  title: string;
  sections: SectionDTO[];
}) {
  const { pending, run } = useRunAction();

  return (
    <div className="flex items-center justify-end gap-2">
      {!isPost && (
        <div className="w-44">
          <CategorySelect
            sections={sections}
            value={categoryId ?? ""}
            allowUnsorted
            disabled={pending}
            className="py-1.5 text-[12px]"
            onChange={(value) => run(() => moveBookmark({ bookmarkId, categoryId: value || null }), "Moved")}
          />
        </div>
      )}
      <IconButton
        label={`Move "${title}" to recycle bin`}
        className="hover:text-red-400"
        disabled={pending}
        onClick={() => run(() => trashBookmark(bookmarkId), "Moved to recycle bin")}
      >
        <Trash2 className="size-4" />
      </IconButton>
    </div>
  );
}
