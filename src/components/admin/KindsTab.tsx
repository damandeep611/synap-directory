"use client";

import { useState } from "react";
import { MoreHorizontal, Plus } from "lucide-react";
import { toast } from "sonner";
import { DynamicIcon } from "@/components/shell/DynamicIcon";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createKind, deleteKind, updateKind } from "@/lib/actions/taxonomy";
import type { TaxonomyKind } from "@/lib/queries/taxonomy";

function slugifyLocal(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

type KindsTabProps = {
  kinds: TaxonomyKind[];
  onChanged: () => void;
};

export function KindsTab({ kinds, onChanged }: KindsTabProps) {
  const [editingPatternId, setEditingPatternId] = useState<string | null>(null);
  const [patternDraft, setPatternDraft] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<TaxonomyKind | null>(null);

  async function handleToggleHasContent(kind: TaxonomyKind, next: boolean) {
    const res = await updateKind({ id: kind.id, hasContent: next });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(
      next
        ? `Body editor enabled for "${kind.name}"`
        : `Body editor disabled for "${kind.name}"`
    );
    onChanged();
  }

  function startEditPattern(kind: TaxonomyKind) {
    setEditingPatternId(kind.id);
    setPatternDraft(kind.urlPattern ?? "");
  }

  async function savePattern(kind: TaxonomyKind) {
    const trimmed = patternDraft.trim();
    const current = kind.urlPattern ?? "";
    setEditingPatternId(null);
    if (trimmed === current) return;

    const res = await updateKind({
      id: kind.id,
      urlPattern: trimmed || null,
    });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Updated URL pattern for "${kind.name}"`);
    onChanged();
  }

  async function handleDelete(kind: TaxonomyKind) {
    if (kind.bookmarkCount > 0) {
      toast.error(
        `Cannot delete "${kind.name}" while ${kind.bookmarkCount} bookmark(s) use it.`
      );
      return;
    }
    const res = await deleteKind({ id: kind.id });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Deleted "${kind.name}"`);
    onChanged();
  }

  return (
    <div className="flex flex-col gap-3.5">
      <div className="overflow-x-auto bg-[var(--bg-dialog)] border border-[var(--border)] rounded-[14px]">
        <div className="min-w-[780px] flex flex-col">
          <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)_120px_minmax(0,1.8fr)_70px_40px] gap-3.5 items-center h-10 px-4 text-[12px] text-[var(--text-4)] border-b border-[var(--border)]">
            <span>Kind</span>
            <span>Slug</span>
            <span>Body editor</span>
            <span>Auto-detect from URL</span>
            <span className="text-right">Items</span>
            <span />
          </div>

          {kinds.map((k) => {
            const isEditingPattern = editingPatternId === k.id;
            return (
              <div
                key={k.id}
                className="group grid grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)_120px_minmax(0,1.8fr)_70px_40px] gap-3.5 items-center min-h-[50px] px-4 border-b border-white/[0.05] hover:bg-white/[0.02]"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 flex-none rounded-[8px] bg-[var(--bg-chip)] flex items-center justify-center text-[var(--text-2)]">
                    <DynamicIcon name={k.icon} size={14} strokeWidth={1.9} />
                  </span>
                  <span className="text-[13.5px] font-medium text-[var(--text-1)] truncate">
                    {k.name}
                  </span>
                </span>

                <span className="font-mono text-[12px] text-[var(--text-3)] truncate">
                  {k.slug}
                </span>

                <div>
                  <Switch
                    checked={k.hasContent}
                    onCheckedChange={(checked) =>
                      handleToggleHasContent(k, checked)
                    }
                    aria-label={`Body editor for ${k.name}`}
                  />
                </div>

                <div className="min-w-0">
                  {isEditingPattern ? (
                    <input
                      value={patternDraft}
                      onChange={(e) => setPatternDraft(e.target.value)}
                      onBlur={() => savePattern(k)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          savePattern(k);
                        } else if (e.key === "Escape") {
                          setEditingPatternId(null);
                        }
                      }}
                      placeholder="e.g. github.com/*/*"
                      autoFocus
                      className="w-full h-7 px-2 bg-[var(--bg-panel)] border border-[var(--accent)] rounded-[6px] font-mono text-[12px] text-[var(--text-1)] outline-none"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => startEditPattern(k)}
                      title="Click to edit URL pattern"
                      className={`w-full text-left font-mono text-[12px] truncate px-1.5 py-1 -mx-1.5 rounded-[6px] hover:bg-white/[0.05] cursor-text ${
                        k.urlPattern
                          ? "text-[var(--text-2)]"
                          : "text-[var(--text-4)] italic"
                      }`}
                    >
                      {k.urlPattern || "None"}
                    </button>
                  )}
                </div>

                <span className="text-[12.5px] text-[var(--text-2)] text-right tabular-nums">
                  {k.bookmarkCount}
                </span>

                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <button
                        type="button"
                        aria-label={`More actions for ${k.name}`}
                        className="w-7 h-7 flex items-center justify-center rounded-[6px] text-[var(--text-3)] hover:bg-white/[0.06] cursor-pointer"
                      >
                        <MoreHorizontal className="h-3.5 w-3.5" />
                      </button>
                    }
                  />
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setRenameTarget(k)}>
                      Rename / Icon
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => startEditPattern(k)}>
                      Edit URL pattern
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={k.bookmarkCount > 0}
                      className="text-[var(--danger)] focus:text-[var(--danger)]"
                      onClick={() => handleDelete(k)}
                    >
                      {k.bookmarkCount > 0
                        ? `Delete (${k.bookmarkCount} in use)`
                        : "Delete"}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => setNewOpen(true)}
            className="flex items-center gap-2 h-[46px] px-4 text-[13px] text-[var(--text-2)] hover:bg-white/[0.04] rounded-b-[14px] text-left cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            New kind
          </button>
        </div>
      </div>

      <p className="text-[12.5px] leading-[1.55] text-[var(--text-3)] max-w-[680px]">
        <span className="text-[var(--text-2)]">Body editor</span> adds a text
        field for the content itself; kinds with it on appear on the Prompts
        page. <span className="text-[var(--text-2)]">Auto-detect</span> picks
        the kind when a pasted URL matches the pattern.
      </p>

      {newOpen && (
        <KindDialog
          open={newOpen}
          onOpenChange={setNewOpen}
          onSaved={onChanged}
        />
      )}

      {renameTarget && (
        <KindDialog
          key={renameTarget.id}
          open={Boolean(renameTarget)}
          onOpenChange={(o) => !o && setRenameTarget(null)}
          existing={renameTarget}
          onSaved={onChanged}
        />
      )}
    </div>
  );
}

function KindDialog({
  open,
  onOpenChange,
  existing,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existing?: TaxonomyKind;
  onSaved: () => void;
}) {
  const [name, setName] = useState(existing?.name ?? "");
  const [slug, setSlug] = useState(existing?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(existing));
  const [icon, setIcon] = useState(existing?.icon ?? "bookmark");
  const [hasContent, setHasContent] = useState(existing?.hasContent ?? false);
  const [urlPattern, setUrlPattern] = useState(existing?.urlPattern ?? "");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = existing
      ? await updateKind({
          id: existing.id,
          name,
          slug,
          icon,
          hasContent,
          urlPattern: urlPattern.trim() || null,
        })
      : await createKind({
          name,
          slug,
          icon,
          hasContent,
          urlPattern: urlPattern.trim() || null,
        });
    setSaving(false);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(existing ? `Updated "${name.trim()}"` : `Created "${name.trim()}"`);
    onOpenChange(false);
    onSaved();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>{existing ? `Edit ${existing.name}` : "New kind"}</DialogTitle>
          <DialogDescription>
            Kinds classify what a bookmark is and control whether it uses the body editor.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12.5px] text-[var(--text-2)]">Name</span>
            <input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!slugTouched) setSlug(slugifyLocal(e.target.value));
              }}
              placeholder="e.g. Prompt"
              autoFocus
              required
              className="h-[34px] px-2.5 bg-[var(--bg-panel)] border border-white/10 rounded-[8px] text-[13.5px] text-[var(--text-1)] outline-none focus:border-[var(--accent)]"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12.5px] text-[var(--text-2)]">Slug</span>
            <input
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              placeholder="prompt"
              required
              className="h-[34px] px-2.5 bg-[var(--bg-panel)] border border-white/10 rounded-[8px] text-[13px] font-mono text-[var(--text-2)] outline-none focus:border-[var(--accent)]"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12.5px] text-[var(--text-2)]">
              Lucide icon name
            </span>
            <div className="flex items-center gap-2">
              <span className="w-[34px] h-[34px] flex-none rounded-[8px] bg-[var(--bg-chip)] flex items-center justify-center text-[var(--text-2)]">
                <DynamicIcon name={icon} size={15} />
              </span>
              <input
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                placeholder="bookmark"
                className="flex-1 h-[34px] px-2.5 bg-[var(--bg-panel)] border border-white/10 rounded-[8px] text-[13px] font-mono text-[var(--text-2)] outline-none focus:border-[var(--accent)]"
              />
            </div>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12.5px] text-[var(--text-2)]">
              Auto-detect URL pattern
            </span>
            <input
              value={urlPattern}
              onChange={(e) => setUrlPattern(e.target.value)}
              placeholder="e.g. github.com/*/*"
              className="h-[34px] px-2.5 bg-[var(--bg-panel)] border border-white/10 rounded-[8px] text-[13px] font-mono text-[var(--text-2)] outline-none focus:border-[var(--accent)]"
            />
          </label>

          <div className="flex items-center justify-between py-1">
            <span className="text-[13px] text-[var(--text-2)]">Body editor</span>
            <Switch checked={hasContent} onCheckedChange={setHasContent} />
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-8 px-3 rounded-[8px] text-[13px] text-[var(--text-2)] hover:bg-white/[0.05] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-8 px-3.5 rounded-[8px] bg-[var(--text-1)] text-[var(--bg-app)] text-[13px] font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving…" : existing ? "Save" : "Create"}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
