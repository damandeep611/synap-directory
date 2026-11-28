"use client";

import { useState } from "react";
import {
  FolderInput,
  Lock,
  Maximize2,
  Pencil,
  Pin,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useQuickAdd } from "@/components/admin/QuickAddProvider";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { formatAge } from "@/lib/format";
import {
  deleteBookmarks,
  moveBookmarks,
  togglePin,
} from "@/lib/actions/bookmarks";
import type { BookmarkItem, CategoryOption } from "@/lib/queries/bookmarks";
import { Thumbnail } from "./Thumbnail";

type BookmarkCardProps = {
  bookmark: BookmarkItem;
  isAdmin: boolean;
  categories: CategoryOption[];
  selected: boolean;
  onToggleSelect: (id: string) => void;
  onOpenDetail: (id: string) => void;
};

export function BookmarkCard({
  bookmark,
  isAdmin,
  categories,
  selected,
  onToggleSelect,
  onOpenDetail,
}: BookmarkCardProps) {
  const [moveOpen, setMoveOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const quickAdd = useQuickAdd();

  const handleLinkClick = () => {
    if (bookmark.url && typeof navigator !== "undefined" && navigator.sendBeacon) {
      navigator.sendBeacon(`/api/bookmarks/${bookmark.id}/click`);
    }
  };

  const handlePin = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await togglePin(bookmark.id);
      toast.success(res.pinned ? "Pinned to sidebar" : "Unpinned");
    } catch {
      toast.error("Failed to update pin");
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (categoryId: string | null) => {
    if (busy) return;
    setBusy(true);
    setMoveOpen(false);
    try {
      await moveBookmarks([bookmark.id], categoryId);
      toast.success("Moved bookmark");
    } catch {
      toast.error("Failed to move bookmark");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await deleteBookmarks([bookmark.id]);
      setConfirmDelete(false);
      toast.success("Bookmark deleted");
    } catch {
      toast.error("Failed to delete bookmark");
    } finally {
      setBusy(false);
    }
  };

  const isPinned = Boolean(bookmark.pinnedAt);

  return (
    <div className="group relative">
      <a
        href={bookmark.url ?? "#"}
        target={bookmark.url ? "_blank" : undefined}
        rel={bookmark.url ? "noopener noreferrer" : undefined}
        onClick={(e) => {
          if (!bookmark.url) {
            e.preventDefault();
            onOpenDetail(bookmark.id);
            return;
          }
          handleLinkClick();
        }}
        className="flex flex-col gap-3 no-underline text-inherit"
      >
        <div className="transition-all duration-200 ease-[cubic-bezier(.2,.8,.2,1)] group-hover:-translate-y-0.5">
          <Thumbnail
            title={bookmark.title}
            imageUrl={bookmark.imageUrl}
            className="transition-colors duration-200 group-hover:border-white/[0.14]"
          />
        </div>

        <div className="flex flex-col gap-[3px] px-0.5">
          <div className="flex items-baseline gap-2 min-w-0">
            <span className="flex-1 min-w-0 truncate text-[13.5px] font-medium text-[var(--text-1)]">
              {bookmark.title}
            </span>
            {isAdmin && bookmark.visibility === "pro" && (
              <span
                title="Visible to you and paid members"
                className="inline-flex items-center gap-1 h-[18px] px-1.5 rounded-[5px] bg-[var(--accent-soft)] text-[var(--accent-text)] text-[11px] font-medium shrink-0"
              >
                <Lock size={10} strokeWidth={2.4} />
                Pro
              </span>
            )}
            <span className="text-[12px] text-[var(--text-4)] shrink-0">
              {formatAge(bookmark.createdAt)}
            </span>
          </div>

          <span className="text-[12.5px] text-[var(--text-3)] truncate">
            {bookmark.description || "\u00A0"}
          </span>

          <span className="text-[12px] text-[var(--text-4)] truncate">
            {bookmark.kindName}
            {bookmark.domain ? ` · ${bookmark.domain}` : ""}
          </span>
        </div>
      </a>

      {/* Visitor detail trigger */}
      {!isAdmin && (
        <button
          type="button"
          onClick={() => onOpenDetail(bookmark.id)}
          aria-label={`Show details for ${bookmark.title}`}
          title="Details"
          className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 absolute top-2.5 right-2.5 w-[30px] h-[30px] flex items-center justify-center rounded-[8px] bg-[var(--bg-overlay)] border border-white/10 text-[var(--text-soft)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-1)] cursor-pointer"
        >
          <Maximize2 size={14} strokeWidth={1.9} />
        </button>
      )}

      {/* Admin controls (siblings of <a>, never nested inside it) */}
      {isAdmin && (
        <>
          <div
            className={`transition-opacity duration-150 absolute top-2.5 left-2.5 w-6 h-6 flex items-center justify-center rounded-[6px] bg-[var(--bg-overlay)] border border-white/10 ${
              selected || moveOpen
                ? "opacity-100"
                : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
            }`}
          >
            <input
              type="checkbox"
              checked={selected}
              onChange={() => onToggleSelect(bookmark.id)}
              aria-label={`Select ${bookmark.title}`}
              className="w-3.5 h-3.5 m-0 accent-[var(--text-1)] cursor-pointer"
            />
          </div>

          <div
            role="toolbar"
            aria-label="Bookmark actions"
            className={`transition-opacity duration-150 absolute top-2.5 right-2.5 flex items-center gap-0.5 p-0.5 rounded-[8px] bg-[var(--bg-overlay)] border border-white/10 ${
              moveOpen
                ? "opacity-100"
                : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
            }`}
          >
            <button
              type="button"
              onClick={() => onOpenDetail(bookmark.id)}
              aria-label="Show details"
              title="Details"
              className="w-7 h-7 flex items-center justify-center rounded-[6px] text-[var(--text-soft)] hover:bg-white/10 hover:text-[var(--text-1)] transition-colors cursor-pointer"
            >
              <Maximize2 size={14} strokeWidth={1.9} />
            </button>

            <button
              type="button"
              onClick={() =>
                quickAdd?.openEdit({
                  id: bookmark.id,
                  title: bookmark.title,
                  url: bookmark.url,
                  description: bookmark.description,
                  notes: bookmark.notes,
                  content: null,
                  imageUrl: bookmark.imageUrl,
                  kindId: bookmark.kindId,
                  categoryId: bookmark.categoryId,
                  visibility: bookmark.visibility,
                  tags: bookmark.tags.map((t) => t.slug),
                })
              }
              aria-label="Edit"
              title="Edit"
              className="w-7 h-7 flex items-center justify-center rounded-[6px] text-[var(--text-soft)] hover:bg-white/10 hover:text-[var(--text-1)] transition-colors cursor-pointer"
            >
              <Pencil size={14} strokeWidth={1.9} />
            </button>

            <button
              type="button"
              onClick={handlePin}
              disabled={busy}
              aria-label={isPinned ? "Unpin from sidebar" : "Pin to sidebar"}
              title={isPinned ? "Unpin" : "Pin to sidebar"}
              className={`w-7 h-7 flex items-center justify-center rounded-[6px] hover:bg-white/10 transition-colors cursor-pointer ${
                isPinned
                  ? "text-[var(--accent-text)]"
                  : "text-[var(--text-soft)] hover:text-[var(--text-1)]"
              }`}
            >
              <Pin size={14} strokeWidth={1.9} />
            </button>

            <Popover open={moveOpen} onOpenChange={setMoveOpen}>
              <PopoverTrigger
                type="button"
                aria-label="Move to category"
                title="Move to category"
                className="w-7 h-7 flex items-center justify-center rounded-[6px] text-[var(--text-soft)] hover:bg-white/10 hover:text-[var(--text-1)] transition-colors cursor-pointer"
              >
                <FolderInput size={14} strokeWidth={1.9} />
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-60 p-1.5 bg-[var(--bg-popover)] border-white/[0.09] max-h-72 overflow-y-auto"
              >
                <div className="px-2 py-1 text-[11.5px] font-medium text-[var(--text-4)]">
                  Move to category
                </div>
                <button
                  type="button"
                  onClick={() => handleMove(null)}
                  className={`w-full text-left px-2 py-1.5 rounded-[6px] text-[13px] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer ${
                    bookmark.categoryId === null
                      ? "text-[var(--text-1)] font-medium bg-[var(--bg-hover)]/60"
                      : "text-[var(--text-3)]"
                  }`}
                >
                  Uncategorized
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleMove(cat.id)}
                    style={{ paddingLeft: `${8 + cat.depth * 14}px` }}
                    className={`w-full text-left pr-2 py-1.5 rounded-[6px] text-[13px] truncate hover:bg-[var(--bg-hover)] transition-colors cursor-pointer ${
                      bookmark.categoryId === cat.id
                        ? "text-[var(--text-1)] font-medium bg-[var(--bg-hover)]/60"
                        : "text-[var(--text-2)]"
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </PopoverContent>
            </Popover>

            <span className="w-px h-4 bg-white/10 mx-0.5" />

            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              aria-label="Delete"
              title="Delete"
              className="w-7 h-7 flex items-center justify-center rounded-[6px] text-[var(--danger)] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Trash2 size={14} strokeWidth={1.9} />
            </button>
          </div>

          <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
            <DialogContent className="bg-[var(--bg-dialog)] border-white/10 max-w-md">
              <DialogHeader>
                <DialogTitle>Delete bookmark?</DialogTitle>
                <DialogDescription className="text-[var(--text-3)]">
                  &ldquo;{bookmark.title}&rdquo; will be permanently removed from
                  devbin.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setConfirmDelete(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={busy}
                  onClick={handleDelete}
                  className="bg-[var(--danger)] text-[var(--bg-app)] hover:opacity-90"
                >
                  {busy ? "Deleting…" : "Delete"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
}
