"use client";

import { useState } from "react";
import {
  Eye,
  FolderInput,
  Layers,
  Lock,
  Globe,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { CategoryCommandPopover } from "@/components/admin/CategoryCommandPopover";
import { TagPicker } from "@/components/admin/TagPicker";
import { DynamicIcon } from "@/components/shell/DynamicIcon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type {
  ManageCategoryOption,
  ManageKindOption,
} from "@/lib/queries/manage";
import type { QuickAddTag } from "@/lib/queries/quick-add";
import { cn } from "@/lib/utils";

type ManageBulkBarProps = {
  selectedCount: number;
  categories: ManageCategoryOption[];
  kinds: ManageKindOption[];
  allTags: QuickAddTag[];
  recentTagSlugs: string[];
  busy: boolean;
  moveOpen: boolean;
  onMoveOpenChange: (open: boolean) => void;
  tagsOpen: boolean;
  onTagsOpenChange: (open: boolean) => void;
  onClearSelection: () => void;
  onMove: (categoryId: string | null) => Promise<void>;
  onAddTags: (tagSlugs: string[]) => Promise<void>;
  onSetKind: (kindId: string) => Promise<void>;
  onSetVisibility: (visibility: "public" | "pro") => Promise<void>;
  onDelete: () => Promise<void>;
};

export function ManageBulkBar({
  selectedCount,
  categories,
  kinds,
  allTags,
  recentTagSlugs,
  busy,
  moveOpen,
  onMoveOpenChange,
  tagsOpen,
  onTagsOpenChange,
  onClearSelection,
  onMove,
  onAddTags,
  onSetKind,
  onSetVisibility,
  onDelete,
}: ManageBulkBarProps) {
  const [pendingTags, setPendingTags] = useState<string[]>([]);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  if (selectedCount === 0) return null;

  const handleApplyTags = async () => {
    if (pendingTags.length === 0) return;
    await onAddTags(pendingTags);
    setPendingTags([]);
    onTagsOpenChange(false);
  };

  const handleTagsPopoverChange = (next: boolean) => {
    if (!next) setPendingTags([]);
    onTagsOpenChange(next);
  };

  return (
    <>
      <div className="sticky bottom-7 z-30 mt-6 flex justify-center px-4 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-1 flex-wrap p-1.5 bg-[var(--bg-hover)] border border-[var(--border-strong)] rounded-[12px] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.8)]">
          <span className="flex items-center gap-2 h-8 pl-2.5 pr-2 text-[13px] font-medium text-[var(--text-1)]">
            {selectedCount} selected
            <button
              type="button"
              aria-label="Clear selection"
              onClick={onClearSelection}
              disabled={busy}
              className="flex items-center justify-center size-5 rounded-[5px] bg-white/[0.08] text-[var(--text-2)] hover:bg-white/[0.14] hover:text-[var(--text-1)] transition-colors cursor-pointer"
            >
              <X className="size-2.5" strokeWidth={2.75} />
            </button>
          </span>

          <span className="w-px h-[18px] bg-white/10" />

          <CategoryCommandPopover
            categories={categories}
            placeholder={`Move ${selectedCount} to…`}
            allowUncategorized
            open={moveOpen}
            onOpenChange={onMoveOpenChange}
            side="top"
            align="center"
            onSelect={(catId) => {
              void onMove(catId);
            }}
            trigger={
              <button
                type="button"
                disabled={busy}
                className={cn(
                  "flex items-center gap-[7px] h-8 px-2.5 rounded-[8px] text-[13px] text-[var(--text-nav)] transition-colors cursor-pointer",
                  moveOpen
                    ? "bg-white/10 text-[var(--text-1)]"
                    : "hover:bg-white/[0.05]"
                )}
              >
                <FolderInput className="size-3.5" />
                <span>Move to…</span>
                <kbd className="font-mono text-[10.5px] text-[var(--text-4)]">
                  M
                </kbd>
              </button>
            }
          />

          <Popover open={tagsOpen} onOpenChange={handleTagsPopoverChange}>
            <PopoverTrigger
              render={
                <button
                  type="button"
                  disabled={busy}
                  className={cn(
                    "flex items-center gap-[7px] h-8 px-2.5 rounded-[8px] text-[13px] text-[var(--text-nav)] transition-colors cursor-pointer",
                    tagsOpen
                      ? "bg-white/10 text-[var(--text-1)]"
                      : "hover:bg-white/[0.05]"
                  )}
                >
                  <Tag className="size-3.5" />
                  <span>Add tags</span>
                  <kbd className="font-mono text-[10.5px] text-[var(--text-4)]">
                    T
                  </kbd>
                </button>
              }
            />
            <PopoverContent
              side="top"
              align="center"
              sideOffset={8}
              className="w-[340px] p-3 bg-[var(--bg-raised)] border-[var(--border-strong)] rounded-[12px] shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)]"
            >
              <div className="mb-2 text-[12.5px] font-medium text-[var(--text-1)]">
                Add tags to {selectedCount} bookmark
                {selectedCount === 1 ? "" : "s"}
              </div>
              <TagPicker
                value={pendingTags}
                onChange={setPendingTags}
                allTags={allTags}
                recentTagSlugs={recentTagSlugs}
              />
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <span className="text-[11.5px] text-[var(--text-4)]">
                  Existing tags are kept.
                </span>
                <Button
                  type="button"
                  size="sm"
                  disabled={busy || pendingTags.length === 0}
                  onClick={() => void handleApplyTags()}
                  className="h-7 px-3 text-[12.5px]"
                >
                  Apply
                </Button>
              </div>
            </PopoverContent>
          </Popover>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  disabled={busy}
                  className="flex items-center gap-[7px] h-8 px-2.5 rounded-[8px] text-[13px] text-[var(--text-nav)] hover:bg-white/[0.05] transition-colors cursor-pointer"
                >
                  <Layers className="size-3.5" />
                  <span>Set kind</span>
                </button>
              }
            />
            <DropdownMenuContent
              side="top"
              align="center"
              sideOffset={8}
              className="min-w-[180px]"
            >
              {kinds.map((k) => (
                <DropdownMenuItem
                  key={k.id}
                  onClick={() => void onSetKind(k.id)}
                  className="gap-2"
                >
                  <DynamicIcon
                    name={k.icon}
                    className="size-3.5 text-[var(--text-3)]"
                  />
                  <span>{k.name}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  disabled={busy}
                  className="flex items-center gap-[7px] h-8 px-2.5 rounded-[8px] text-[13px] text-[var(--text-nav)] hover:bg-white/[0.05] transition-colors cursor-pointer"
                >
                  <Eye className="size-3.5" />
                  <span>Visibility</span>
                </button>
              }
            />
            <DropdownMenuContent
              side="top"
              align="center"
              sideOffset={8}
              className="min-w-[160px]"
            >
              <DropdownMenuItem
                onClick={() => void onSetVisibility("public")}
                className="gap-2"
              >
                <Globe className="size-3.5 text-[var(--text-3)]" />
                <span>Public</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => void onSetVisibility("pro")}
                className="gap-2"
              >
                <Lock className="size-3.5 text-[var(--accent-text)]" />
                <span>Pro</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <span className="w-px h-[18px] bg-white/10" />

          <button
            type="button"
            aria-label="Delete selected"
            disabled={busy}
            onClick={() => setDeleteConfirmOpen(true)}
            className="flex items-center justify-center size-8 rounded-[8px] text-[var(--danger)] hover:bg-white/[0.05] transition-colors cursor-pointer"
          >
            <Trash2 className="size-[15px]" />
          </button>
        </div>
      </div>

      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent className="sm:max-w-[400px] bg-[var(--bg-dialog)] border-[var(--border-strong)]">
          <DialogHeader>
            <DialogTitle>
              Delete {selectedCount} bookmark{selectedCount === 1 ? "" : "s"}?
            </DialogTitle>
            <DialogDescription className="text-[var(--text-3)]">
              This will permanently remove {selectedCount} selected bookmark
              {selectedCount === 1 ? "" : "s"} and their tag links. This cannot
              be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteConfirmOpen(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={busy}
              onClick={() => {
                setDeleteConfirmOpen(false);
                void onDelete();
              }}
            >
              Delete {selectedCount}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
