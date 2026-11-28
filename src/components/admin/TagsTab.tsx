"use client";

import { useMemo, useState } from "react";
import { Search, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  deleteUnusedTags,
  mergeTags,
  renameTag,
} from "@/lib/actions/taxonomy";
import { normaliseTag } from "@/lib/tags";
import type { TagSuggestion, TaxonomyTag } from "@/lib/queries/taxonomy";

type TagsTabProps = {
  tags: TaxonomyTag[];
  suggestions: TagSuggestion[];
  onChanged: () => void;
};

export function TagsTab({ tags, suggestions, onChanged }: TagsTabProps) {
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [renameTarget, setRenameTarget] = useState<TaxonomyTag | null>(null);
  const [mergeSource, setMergeSource] = useState<TaxonomyTag | null>(null);

  const maxCount = useMemo(
    () => Math.max(1, ...tags.map((t) => t.bookmarkCount)),
    [tags]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tags;
    return tags.filter(
      (t) =>
        t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q)
    );
  }, [tags, search]);

  async function handleSuggestion(s: TagSuggestion) {
    setBusyId(s.id);
    if (s.type === "merge") {
      const res = await mergeTags({
        sourceId: s.sourceId,
        targetId: s.targetId,
      });
      setBusyId(null);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Merged "${s.sourceName}" into "${s.targetName}"`);
      onChanged();
    } else {
      const res = await deleteUnusedTags();
      setBusyId(null);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Deleted ${res.data?.deleted ?? s.count} unused tag(s)`);
      onChanged();
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {suggestions.length > 0 && (
        <div className="flex flex-col gap-0.5 p-1.5 rounded-[14px] bg-[rgba(139,140,248,0.06)] border border-[rgba(139,140,248,0.2)]">
          <span className="flex items-center gap-1.5 px-2.5 pt-2 pb-1.5 text-[12.5px] font-medium text-[var(--accent-text)]">
            <Sparkles className="h-3 w-3" />
            Cleanup suggestions
          </span>
          {suggestions.map((s) => (
            <div
              key={s.id}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-[9px] flex-wrap"
            >
              <span className="flex-1 text-[13.5px] text-[var(--text-1)]">
                {s.type === "merge"
                  ? `Merge "${s.sourceName}" into "${s.targetName}"`
                  : `${s.count} unused tag${s.count === 1 ? "" : "s"} have no bookmarks`}
              </span>
              <span className="text-[12.5px] text-[var(--text-3)] tabular-nums">
                {s.type === "merge"
                  ? `${s.sourceCount} + ${s.targetCount} bookmarks`
                  : "0 bookmarks"}
              </span>
              <button
                type="button"
                disabled={busyId === s.id}
                onClick={() => handleSuggestion(s)}
                className="h-7 px-3 rounded-[7px] bg-[var(--text-1)] text-[var(--bg-app)] text-[12.5px] font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {busyId === s.id
                  ? "Working…"
                  : s.type === "merge"
                    ? "Merge"
                    : "Delete them"}
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2">
        <label className="flex items-center gap-2 h-[30px] w-[260px] max-w-full px-2.5 bg-[var(--bg-raised)] border border-[var(--border)] rounded-[8px] text-[var(--text-4)]">
          <Search className="h-3.5 w-3.5 flex-none" />
          <input
            aria-label="Search tags"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${tags.length} tags`}
            className="flex-1 min-w-0 bg-transparent border-0 outline-none text-[13px] text-[var(--text-1)] placeholder:text-[var(--text-4)]"
          />
        </label>
        <span className="flex-1" />
        <span className="text-[12.5px] text-[var(--text-4)]">
          Sorted by usage
        </span>
      </div>

      <div className="overflow-x-auto bg-[var(--bg-dialog)] border border-[var(--border)] rounded-[14px]">
        <div className="min-w-[720px] flex flex-col">
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.6fr)_140px] gap-3.5 items-center h-10 px-4 text-[12px] text-[var(--text-4)] border-b border-[var(--border)]">
            <span>Tag</span>
            <span>Used on</span>
            <span>Mostly in</span>
            <span />
          </div>

          {filtered.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-[var(--text-3)]">
              No tags match &ldquo;{search}&rdquo;.
            </div>
          ) : (
            filtered.map((t) => {
              const pct = Math.max(
                t.bookmarkCount > 0 ? 4 : 0,
                Math.round((t.bookmarkCount / maxCount) * 100)
              );
              return (
                <div
                  key={t.id}
                  className="group grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.6fr)_140px] gap-3.5 items-center min-h-[46px] px-4 border-b border-white/[0.05] hover:bg-white/[0.02]"
                >
                  <span className="text-[13.5px] font-medium text-[var(--text-1)] truncate">
                    {t.name}
                  </span>

                  <span className="flex items-center gap-2.5">
                    <span className="flex-1 max-w-[140px] h-1 rounded-full bg-white/[0.06] overflow-hidden">
                      <span
                        style={{ width: `${pct}%` }}
                        className="block h-full rounded-full bg-[var(--accent)]"
                      />
                    </span>
                    <span className="w-7 text-[12.5px] text-[var(--text-2)] tabular-nums">
                      {t.bookmarkCount}
                    </span>
                  </span>

                  <span className="text-[12.5px] text-[var(--text-3)] truncate">
                    {t.mostlyIn.length > 0 ? t.mostlyIn.join(", ") : "—"}
                  </span>

                  <span className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => setRenameTarget(t)}
                      className="h-[26px] px-2 rounded-[6px] text-[12.5px] text-[var(--text-2)] hover:bg-white/[0.06] cursor-pointer"
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      onClick={() => setMergeSource(t)}
                      className="h-[26px] px-2 rounded-[6px] text-[12.5px] text-[var(--text-2)] hover:bg-white/[0.06] cursor-pointer"
                    >
                      Merge…
                    </button>
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>

      {renameTarget && (
        <RenameTagDialog
          key={renameTarget.id}
          tag={renameTarget}
          onClose={() => setRenameTarget(null)}
          onChanged={onChanged}
        />
      )}

      {mergeSource && (
        <MergeTagDialog
          key={mergeSource.id}
          source={mergeSource}
          allTags={tags}
          onClose={() => setMergeSource(null)}
          onChanged={onChanged}
        />
      )}
    </div>
  );
}

function RenameTagDialog({
  tag,
  onClose,
  onChanged,
}: {
  tag: TaxonomyTag;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [name, setName] = useState(tag.name);
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState<{
    id: string;
    name: string;
    slug: string;
  } | null>(null);

  const normalised = normaliseTag(name);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await renameTag({ id: tag.id, name });
    setSaving(false);

    if (!res.ok) {
      if (res.conflictWith) {
        setConflict(res.conflictWith);
        return;
      }
      toast.error(res.error);
      return;
    }
    toast.success(`Renamed "${tag.name}" to "${normalised}"`);
    onClose();
    onChanged();
  }

  async function handleMergeConflict() {
    if (!conflict) return;
    setSaving(true);
    const res = await mergeTags({ sourceId: tag.id, targetId: conflict.id });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Merged "${tag.name}" into "${conflict.name}"`);
    onClose();
    onChanged();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Rename &ldquo;{tag.name}&rdquo;</DialogTitle>
          <DialogDescription>
            Tag names are normalised to lowercase with hyphens.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12.5px] text-[var(--text-2)]">New name</span>
            <input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setConflict(null);
              }}
              autoFocus
              required
              className="h-[34px] px-2.5 bg-[var(--bg-panel)] border border-white/10 rounded-[8px] text-[13.5px] text-[var(--text-1)] outline-none focus:border-[var(--accent)]"
            />
            {normalised && normalised !== name && (
              <span className="text-[12px] text-[var(--text-4)]">
                Saved as <code className="font-mono">{normalised}</code>
              </span>
            )}
          </label>

          {conflict && (
            <div className="p-3 rounded-[9px] bg-[rgba(139,140,248,0.08)] border border-[rgba(139,140,248,0.25)] text-[12.5px] text-[var(--text-2)] flex flex-col gap-2">
              <span>
                Tag <strong className="text-[var(--text-1)]">{conflict.name}</strong>{" "}
                already exists. Merge &ldquo;{tag.name}&rdquo; into it instead?
              </span>
              <button
                type="button"
                disabled={saving}
                onClick={handleMergeConflict}
                className="self-start h-7 px-3 rounded-[7px] bg-[var(--accent)] text-[var(--bg-app)] font-medium text-[12.5px] cursor-pointer"
              >
                Merge into {conflict.name}
              </button>
            </div>
          )}

          <DialogFooter>
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3 rounded-[8px] text-[13px] text-[var(--text-2)] hover:bg-white/[0.05] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !normalised}
              className="h-8 px-3.5 rounded-[8px] bg-[var(--text-1)] text-[var(--bg-app)] text-[13px] font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving…" : "Rename"}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function MergeTagDialog({
  source,
  allTags,
  onClose,
  onChanged,
}: {
  source: TaxonomyTag;
  allTags: TaxonomyTag[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const [targetId, setTargetId] = useState<string>("");
  const [merging, setMerging] = useState(false);

  const candidates = useMemo(
    () => allTags.filter((t) => t.id !== source.id),
    [allTags, source.id]
  );

  const target = candidates.find((t) => t.id === targetId);

  async function handleMerge() {
    if (!targetId) return;
    setMerging(true);
    const res = await mergeTags({ sourceId: source.id, targetId });
    setMerging(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Merged "${source.name}" into "${target?.name}"`);
    onClose();
    onChanged();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>Merge &ldquo;{source.name}&rdquo;</DialogTitle>
          <DialogDescription>
            Move all {source.bookmarkCount} bookmark
            {source.bookmarkCount === 1 ? "" : "s"} from &ldquo;{source.name}
            &rdquo; into another tag and delete &ldquo;{source.name}&rdquo;.
          </DialogDescription>
        </DialogHeader>

        <Command className="border border-[var(--border)] rounded-[10px] bg-[var(--bg-panel)]">
          <CommandInput placeholder="Pick target tag…" />
          <CommandList className="max-h-[220px]">
            <CommandEmpty>No tags found.</CommandEmpty>
            <CommandGroup>
              {candidates.map((t) => (
                <CommandItem
                  key={t.id}
                  value={t.name}
                  onSelect={() => setTargetId(t.id)}
                  className="flex items-center justify-between"
                >
                  <span
                    className={
                      targetId === t.id
                        ? "font-medium text-[var(--accent-text)]"
                        : ""
                    }
                  >
                    {t.name}
                  </span>
                  <span className="text-[12px] text-[var(--text-4)] tabular-nums">
                    {t.bookmarkCount}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>

        <DialogFooter>
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3 rounded-[8px] text-[13px] text-[var(--text-2)] hover:bg-white/[0.05] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!targetId || merging}
            onClick={handleMerge}
            className="h-8 px-3.5 rounded-[8px] bg-[var(--text-1)] text-[var(--bg-app)] text-[13px] font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {merging
              ? "Merging…"
              : target
                ? `Merge into ${target.name}`
                : "Select a tag"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
