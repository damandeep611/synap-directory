"use client";

import { useState } from "react";
import { deleteCategory, deleteSidebarSection, type DeleteMode } from "@/actions/structure";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/lib/cn";
import { useRunAction } from "./useRunAction";

export interface DeleteTarget {
  type: "section" | "category";
  id: string;
  name: string;
  /** How many live links would be affected. */
  itemCount: number;
  categoryCount?: number;
}

/**
 * Asks what to do with the items inside before deleting:
 *  - move them to Unsorted (they stay live, re-file them later), or
 *  - move them to the recycle bin (restorable).
 */
export default function DeleteStructureDialog({ target, onClose }: { target: DeleteTarget; onClose: () => void }) {
  const [mode, setMode] = useState<DeleteMode>("unsort");
  const { pending, run } = useRunAction();

  const isEmpty = target.itemCount === 0;
  const label = target.type === "section" ? "section" : "category";

  const confirm = () =>
    run(
      () => (target.type === "section" ? deleteSidebarSection(target.id, mode) : deleteCategory(target.id, mode)),
      `${target.name} deleted`,
      onClose,
    );

  return (
    <Modal
      open
      onClose={onClose}
      title={`Delete ${label} "${target.name}"?`}
      footer={
        <>
          <Button onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button variant="danger" onClick={confirm} loading={pending}>
            Delete {label}
          </Button>
        </>
      }
    >
      {target.type === "section" && (target.categoryCount ?? 0) > 0 && (
        <p className="mb-3">Its {target.categoryCount} {target.categoryCount === 1 ? "category" : "categories"} will be deleted too.</p>
      )}

      {isEmpty ? (
        <p>It has no resources, so nothing else changes.</p>
      ) : (
        <fieldset className="space-y-2">
          <legend className="mb-2">
            It contains <strong className="text-white">{target.itemCount}</strong> {target.itemCount === 1 ? "resource" : "resources"}. What should happen to {target.itemCount === 1 ? "it" : "them"}?
          </legend>
          <ModeOption
            checked={mode === "unsort"}
            onChange={() => setMode("unsort")}
            title="Move to Unsorted"
            description="They stay saved. Find them under Library → Unsorted and re-file them."
          />
          <ModeOption
            checked={mode === "trash"}
            onChange={() => setMode("trash")}
            title="Move to Recycle Bin"
            description="Hidden from the site. You can restore them later or delete them forever."
          />
        </fieldset>
      )}
    </Modal>
  );
}

function ModeOption({
  checked,
  onChange,
  title,
  description,
}: {
  checked: boolean;
  onChange: () => void;
  title: string;
  description: string;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer gap-3 rounded-lg border p-3 transition-colors",
        checked ? "border-white/30 bg-white/[0.04]" : "border-white/10 hover:border-white/20",
      )}
    >
      <input type="radio" name="delete-mode" checked={checked} onChange={onChange} className="mt-0.5 accent-amber-400" />
      <span>
        <span className="block text-[13px] font-medium text-white">{title}</span>
        <span className="block text-[12px] text-zinc-500">{description}</span>
      </span>
    </label>
  );
}
