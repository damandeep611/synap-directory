"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Link2, Loader2, Lock, X } from "lucide-react";
import { toast } from "sonner";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  fetchMetadataAction,
  saveBookmark,
  type EditableBookmark,
  type FetchMetadataResult,
  type SuggestedCategoryOption,
} from "@/lib/actions/bookmarks";
import type { QuickAddData } from "@/lib/queries/quick-add";
import { detectKindFromUrl } from "@/lib/url-pattern";
import { TagPicker } from "./TagPicker";

type QuickAddDialogProps = {
  open: boolean;
  data: QuickAddData;
  initialEdit?: EditableBookmark | null;
  defaultKindId?: string;
  defaultCategoryId?: string | null;
  defaultUrl?: string;
  defaultNotes?: string;
  onSaved?: () => void | Promise<void>;
  onClose: () => void;
};

export function QuickAddDialog({
  open,
  data,
  initialEdit,
  defaultKindId,
  defaultCategoryId,
  defaultUrl,
  defaultNotes,
  onSaved,
  onClose,
}: QuickAddDialogProps) {
  const router = useRouter();
  const isEdit = Boolean(initialEdit);

  const fallbackKindId =
    defaultKindId ?? data.kinds[0]?.id ?? "";

  const [url, setUrl] = useState(initialEdit?.url ?? defaultUrl ?? "");
  const [title, setTitle] = useState(initialEdit?.title ?? "");
  const [description, setDescription] = useState(
    initialEdit?.description ?? ""
  );
  const [imageUrl, setImageUrl] = useState<string | null>(
    initialEdit?.imageUrl ?? null
  );
  const [kindId, setKindId] = useState(
    initialEdit?.kindId ?? fallbackKindId
  );
  const [kindHint, setKindHint] = useState<string>(
    initialEdit ? "Set manually" : ""
  );
  const [categoryId, setCategoryId] = useState<string | null>(
    initialEdit?.categoryId ?? defaultCategoryId ?? null
  );
  const [selectedTags, setSelectedTags] = useState<string[]>(
    initialEdit?.tags ?? []
  );
  const [suggestedTags, setSuggestedTags] = useState<string[]>([]);
  const [similarTags, setSimilarTags] = useState<string[]>([]);
  const [suggestedCategories, setSuggestedCategories] = useState<
    SuggestedCategoryOption[]
  >([]);
  const [categorySuggested, setCategorySuggested] = useState(false);
  const [sourceLabel, setSourceLabel] = useState<string | undefined>(undefined);
  const [visibility, setVisibility] = useState<"public" | "pro">(
    initialEdit?.visibility ?? "public"
  );
  const [notes, setNotes] = useState(initialEdit?.notes ?? defaultNotes ?? "");
  const [content, setContent] = useState(initialEdit?.content ?? "");
  const [addAnother, setAddAnother] = useState(false);

  const [fetchState, setFetchState] = useState<
    "idle" | "fetching" | "fetched"
  >("idle");
  const [duplicate, setDuplicate] =
    useState<FetchMetadataResult["duplicate"]>(null);
  const [catOpen, setCatOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const lastFetchedUrlRef = useRef<string>(initialEdit?.url ?? "");
  const urlInputRef = useRef<HTMLInputElement>(null);

  const selectedKind = useMemo(
    () => data.kinds.find((k) => k.id === kindId) ?? data.kinds[0],
    [data.kinds, kindId]
  );

  const scopedCategories = useMemo(() => {
    const scope = selectedKind?.hasContent ? "prompts" : "library";
    return data.categories.filter((c) => c.scope === scope);
  }, [data.categories, selectedKind]);

  const selectedCategory = useMemo(
    () => scopedCategories.find((c) => c.id === categoryId) ?? null,
    [scopedCategories, categoryId]
  );

  const categoryParts = useMemo(() => {
    if (!selectedCategory) return null;
    const byId = new Map(data.categories.map((c) => [c.id, c]));
    const parent = selectedCategory.parentId
      ? byId.get(selectedCategory.parentId)
      : null;
    return {
      parent: parent?.name ?? null,
      leaf: selectedCategory.name,
    };
  }, [selectedCategory, data.categories]);

  const resetForm = useCallback(() => {
    setUrl("");
    setTitle("");
    setDescription("");
    setImageUrl(null);
    setKindId(fallbackKindId);
    setKindHint("");
    setCategoryId(defaultCategoryId ?? null);
    setSelectedTags([]);
    setSuggestedTags([]);
    setSimilarTags([]);
    setSuggestedCategories([]);
    setCategorySuggested(false);
    setSourceLabel(undefined);
    setVisibility("public");
    setNotes("");
    setContent("");
    setFetchState("idle");
    setDuplicate(null);
    lastFetchedUrlRef.current = "";
    window.setTimeout(() => urlInputRef.current?.focus(), 30);
  }, [fallbackKindId, defaultCategoryId]);

  const runFetch = useCallback(
    async (rawUrl: string) => {
      const trimmed = rawUrl.trim();
      if (!trimmed || trimmed === lastFetchedUrlRef.current) return;
      lastFetchedUrlRef.current = trimmed;

      // Auto-detect kind from urlPattern
      const match = detectKindFromUrl(trimmed, data.kinds);
      if (match) {
        setKindId(match.kind.id);
        setKindHint(`Matched ${match.matchedHost}`);
      }

      setFetchState("fetching");
      setDuplicate(null);
      try {
        const res = await fetchMetadataAction(trimmed, initialEdit?.id);
        setDuplicate(res.duplicate);
        if (res.metadata.title) {
          setTitle((prev) => prev || res.metadata.title);
        }
        if (res.metadata.description) {
          setDescription((prev) => prev || res.metadata.description);
        }
        if (res.metadata.imageUrl) {
          setImageUrl((prev) => prev || res.metadata.imageUrl);
        }
        setSuggestedTags(res.metadata.suggestedTags);
        setSimilarTags(res.similarTags);
        setSuggestedCategories(res.suggestedCategories);
        if (!isEdit && res.suggestedCategories.length > 0) {
          setCategoryId((prev) => {
            if (prev !== null) return prev;
            setCategorySuggested(true);
            return res.suggestedCategories[0].id;
          });
        }
        setSourceLabel(res.metadata.sourceLabel);
        setFetchState("fetched");
      } catch {
        setFetchState("idle");
      }
    },
    [data.kinds, initialEdit?.id, isEdit]
  );

  useEffect(() => {
    if (open && !initialEdit && defaultUrl) {
      void runFetch(defaultUrl);
    }
  }, [open, initialEdit, defaultUrl, runFetch]);

  const handleSave = useCallback(async () => {
    if (saving) return;
    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }
    if (!selectedKind?.hasContent && !url.trim()) {
      toast.error("URL is required");
      return;
    }

    setSaving(true);
    try {
      await saveBookmark({
        id: initialEdit?.id,
        title: title.trim(),
        url: url.trim() || null,
        description: description.trim() || null,
        notes: notes.trim() || null,
        content: selectedKind?.hasContent ? content : null,
        imageUrl,
        kindId,
        categoryId,
        visibility,
        tags: selectedTags,
      });

      await onSaved?.();

      toast.success("Saved");
      router.refresh();

      if (!isEdit && addAnother) {
        resetForm();
      } else {
        onClose();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }, [
    saving,
    title,
    selectedKind,
    url,
    initialEdit?.id,
    description,
    notes,
    content,
    imageUrl,
    kindId,
    categoryId,
    visibility,
    selectedTags,
    onSaved,
    router,
    isEdit,
    addAnother,
    resetForm,
    onClose,
  ]);

  // Cmd/Ctrl+Enter saves
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        void handleSave();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, handleSave]);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="w-[600px] max-w-[calc(100vw-32px)] sm:max-w-[600px] max-h-[90vh] overflow-y-auto p-0 gap-0 bg-[var(--bg-dialog)] border border-white/[0.09] rounded-[16px] shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_40px_100px_-30px_rgba(0,0,0,0.9)]"
      >
        <DialogTitle className="sr-only">
          {isEdit ? "Edit bookmark" : "Add bookmark"}
        </DialogTitle>

        {/* URL row */}
        <div className="flex items-center gap-2.5 px-4 py-3.5">
          <Link2 size={15} strokeWidth={1.9} className="text-[var(--text-4)] shrink-0" />
          <input
            ref={urlInputRef}
            type="text"
            aria-label="URL"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData("text");
              if (pasted) {
                window.setTimeout(() => void runFetch(pasted), 10);
              }
            }}
            onBlur={() => void runFetch(url)}
            placeholder={
              selectedKind?.hasContent
                ? "Optional source URL…"
                : "Paste a URL (github.com/…)"
            }
            className="flex-1 min-w-0 bg-transparent border-0 outline-none focus-visible:shadow-none text-[var(--text-1)] placeholder:text-[var(--text-4)] font-mono text-[13px]"
          />

          {fetchState === "fetching" && (
            <span className="flex items-center gap-1.5 text-[12px] text-[var(--text-3)] shrink-0">
              <Loader2 size={12} className="animate-spin" />
              Fetching…
            </span>
          )}
          {fetchState === "fetched" && (
            <span className="flex items-center gap-1 text-[12px] text-[var(--text-3)] shrink-0">
              <Check size={12} strokeWidth={2.6} className="text-[var(--success)]" />
              Fetched
            </span>
          )}

          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-[7px] border-0 bg-transparent text-[var(--text-3)] hover:bg-white/[0.06] hover:text-[var(--text-1)] cursor-pointer shrink-0 transition-colors"
          >
            <X size={14} strokeWidth={2} />
          </button>
        </div>

        {/* Duplicate warning */}
        {duplicate && (
          <div className="mx-4 mb-3 px-3 py-2 rounded-[8px] bg-[rgba(233,179,95,0.12)] border border-[rgba(233,179,95,0.28)] flex items-center justify-between gap-3 text-[12.5px]">
            <span className="text-[var(--warn)] truncate">
              Already saved: <strong className="font-medium">{duplicate.title}</strong>
            </span>
            <Link
              href={
                duplicate.hasContent
                  ? "/prompts"
                  : `/library?b=${duplicate.id}`
              }
              onClick={onClose}
              className="text-[var(--text-1)] underline underline-offset-2 shrink-0"
            >
              Already saved — open it
            </Link>
          </div>
        )}

        {/* Preview row */}
        <div className="mx-4 pt-3.5 pb-4 border-t border-white/[0.06] flex gap-3.5 items-start">
          <div className="w-[112px] h-[70px] shrink-0 rounded-[8px] bg-[var(--bg-hover)] border border-[var(--border)] overflow-hidden flex flex-col justify-center">
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl}
                alt=""
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="p-2 flex flex-col gap-1.5 h-full">
                <span className="w-3/5 h-1 rounded-[2px] bg-white/25" />
                <span className="w-5/6 h-[3px] rounded-[2px] bg-white/10" />
                <span className="w-2/3 h-[3px] rounded-[2px] bg-white/10" />
                <span className="flex-1" />
                <span className="flex gap-1">
                  <span className="w-[18px] h-[3px] rounded-[2px] bg-white/15" />
                  <span className="w-[18px] h-[3px] rounded-[2px] bg-white/15" />
                </span>
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0 flex flex-col gap-1">
            <input
              type="text"
              aria-label="Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title"
              className="w-full bg-transparent border-0 outline-none focus-visible:shadow-none p-0 text-[16px] font-semibold tracking-[-0.01em] text-[var(--text-1)] placeholder:text-[var(--text-4)]"
            />
            <textarea
              aria-label="Description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description…"
              className="w-full resize-none bg-transparent border-0 outline-none focus-visible:shadow-none p-0 text-[13px] leading-[1.45] text-[var(--text-2)] placeholder:text-[var(--text-4)]"
            />
            {sourceLabel && (
              <span className="text-[12px] text-[var(--text-4)] truncate">
                {sourceLabel}
              </span>
            )}
          </div>
        </div>

        {/* Property rows */}
        <div className="mx-4 pt-3.5 pb-[18px] border-t border-white/[0.06] grid grid-cols-[84px_minmax(0,1fr)] gap-3 items-start text-[13px]">
          {/* Kind */}
          <span className="text-[var(--text-3)] pt-1.5">Kind</span>
          <div className="flex items-center gap-2.5 flex-wrap">
            <div
              role="radiogroup"
              aria-label="Kind"
              className="flex flex-wrap p-0.5 bg-white/[0.035] border border-white/[0.06] rounded-[8px]"
            >
              {data.kinds.map((k) => {
                const active = k.id === kindId;
                return (
                  <button
                    key={k.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setKindId(k.id);
                      setKindHint("Set manually");
                      if (
                        selectedKind?.hasContent !== k.hasContent
                      ) {
                        setCategoryId(null);
                      }
                    }}
                    className={`h-6 px-[9px] border-0 rounded-[6px] text-[12.5px] cursor-pointer transition-colors ${
                      active
                        ? "bg-white/10 text-[var(--text-1)] font-medium"
                        : "bg-transparent text-[var(--text-3)] hover:text-[var(--text-1)]"
                    }`}
                  >
                    {k.name}
                  </button>
                );
              })}
            </div>
            {kindHint && (
              <span className="text-[12px] text-[var(--text-4)]">
                {kindHint}
              </span>
            )}
          </div>

          {/* Prompt content (when kind.hasContent is true) */}
          {selectedKind?.hasContent && (
            <>
              <span className="text-[var(--text-3)] pt-1.5">Content</span>
              <textarea
                aria-label="Prompt content"
                rows={8}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write your prompt template… Use {{variable}} for blanks."
                className="w-full resize-y px-2.5 py-2 bg-[var(--bg-inset)] border border-white/[0.08] rounded-[8px] font-mono text-[12.5px] leading-[1.6] text-[var(--text-1)] placeholder:text-[var(--text-4)] outline-none focus:border-[rgba(139,140,248,0.55)] focus:shadow-[0_0_0_3px_rgba(139,140,248,0.12)]"
              />
            </>
          )}

          {/* Category */}
          <span className="text-[var(--text-3)] pt-1.5">Category</span>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <Popover open={catOpen} onOpenChange={setCatOpen}>
                <PopoverTrigger
                  type="button"
                  className="flex items-center gap-2 h-[30px] max-w-full px-2 border border-white/[0.08] rounded-[8px] bg-transparent hover:bg-white/[0.05] text-[var(--text-1)] text-[13px] cursor-pointer transition-colors"
                >
                  {categoryParts ? (
                    <>
                      {categoryParts.parent && (
                        <>
                          <span className="text-[var(--text-3)] truncate">
                            {categoryParts.parent}
                          </span>
                          <span className="text-[var(--text-4)]">/</span>
                        </>
                      )}
                      <span className="truncate">{categoryParts.leaf}</span>
                    </>
                  ) : (
                    <span className="text-[var(--text-3)]">Uncategorized</span>
                  )}
                  <ChevronDown
                    size={12}
                    strokeWidth={2.2}
                    className="text-[var(--text-4)] shrink-0"
                  />
                </PopoverTrigger>

                <PopoverContent
                  align="start"
                  className="w-[280px] p-0 bg-[var(--bg-raised)] border-[var(--border-strong)]"
                >
                  <Command className="bg-transparent">
                    <CommandInput placeholder="Search categories…" />
                    <CommandList className="max-h-[240px]">
                      <CommandEmpty>No category found.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          value="uncategorized"
                          onSelect={() => {
                            setCategoryId(null);
                            setCategorySuggested(false);
                            setCatOpen(false);
                          }}
                          className="cursor-pointer text-[var(--text-3)]"
                        >
                          Uncategorized
                        </CommandItem>
                        {scopedCategories.map((cat) => (
                          <CommandItem
                            key={cat.id}
                            value={`${cat.path} ${cat.name}`}
                            onSelect={() => {
                              setCategoryId(cat.id);
                              setCategorySuggested(false);
                              setCatOpen(false);
                            }}
                            className="cursor-pointer"
                          >
                            <span
                              style={{ paddingLeft: `${cat.depth * 12}px` }}
                              className="flex-1 truncate"
                            >
                              {cat.name}
                            </span>
                            {cat.id === categoryId && (
                              <Check
                                size={13}
                                className="text-[var(--accent-text)] shrink-0"
                              />
                            )}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>

              {categorySuggested && (
                <span className="text-[11.5px] text-[var(--accent-text)]">
                  Suggested
                </span>
              )}
            </div>

            {suggestedCategories.length > 1 && (
              <div className="flex items-center gap-1.5 flex-wrap text-[12px] text-[var(--text-4)]">
                <span>Also fits:</span>
                {suggestedCategories.slice(1, 3).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCategoryId(cat.id);
                      setCategorySuggested(false);
                    }}
                    className={`bg-transparent border-0 p-0 text-[12px] cursor-pointer hover:underline ${
                      categoryId === cat.id
                        ? "text-[var(--accent-text)] font-medium"
                        : "text-[var(--text-2)] hover:text-[var(--text-1)]"
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Tags */}
          <span className="text-[var(--text-3)] pt-1.5">Tags</span>
          <TagPicker
            value={selectedTags}
            onChange={setSelectedTags}
            allTags={data.tags}
            recentTagSlugs={data.recentTagSlugs}
            suggestedTags={suggestedTags}
            similarTags={similarTags}
          />

          {/* Visibility */}
          <span className="text-[var(--text-3)] pt-1.5">Visibility</span>
          <div className="flex items-center gap-2.5 flex-wrap">
            <div
              role="radiogroup"
              aria-label="Visibility"
              className="flex p-0.5 bg-white/[0.035] border border-white/[0.06] rounded-[8px]"
            >
              {(
                [
                  { id: "public", label: "Public" },
                  { id: "pro", label: "Pro only" },
                ] as const
              ).map((opt) => {
                const active = visibility === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setVisibility(opt.id)}
                    className={`flex items-center gap-1.5 h-6 px-2.5 border-0 rounded-[6px] text-[12.5px] cursor-pointer transition-colors ${
                      active
                        ? "bg-white/10 text-[var(--text-1)] font-medium"
                        : "bg-transparent text-[var(--text-3)] hover:text-[var(--text-1)]"
                    }`}
                  >
                    {opt.id === "pro" && <Lock size={11} strokeWidth={2.2} />}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
            <span className="text-[12px] text-[var(--text-4)]">
              {visibility === "pro"
                ? "Only you and paid members can see it"
                : "Everyone can see it"}
            </span>
          </div>

          {/* Notes */}
          <span className="text-[var(--text-3)] pt-1.5">Notes</span>
          <div className="flex flex-col gap-1">
            <textarea
              aria-label="Notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="When you'd reach for it…"
              className="w-full resize-y px-[9px] py-[7px] bg-transparent border border-white/[0.08] rounded-[8px] text-[13px] leading-[1.5] text-[var(--text-1)] placeholder:text-[var(--text-4)] outline-none focus:border-[rgba(139,140,248,0.55)] focus:shadow-[0_0_0_3px_rgba(139,140,248,0.12)]"
            />
            <span className="text-[12px] text-[var(--text-4)]">
              When you&apos;d reach for it. AI search reads this.
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center gap-2 flex-wrap px-3 pl-4 py-2.5 border-t border-white/[0.06]">
          {!isEdit && (
            <label className="flex items-center gap-2 text-[12.5px] text-[var(--text-3)] cursor-pointer">
              <input
                type="checkbox"
                checked={addAnother}
                onChange={(e) => setAddAnother(e.target.checked)}
                className="w-[13px] h-[13px] m-0 accent-[var(--text-1)] cursor-pointer"
              />
              Add another
            </label>
          )}
          <span className="flex-1" />
          <button
            type="button"
            onClick={onClose}
            className="h-[30px] flex items-center gap-2 px-2.5 rounded-[8px] border-0 bg-transparent hover:bg-white/[0.05] text-[var(--text-2)] text-[13px] cursor-pointer transition-colors"
          >
            <span>Cancel</span>
            <kbd className="font-mono text-[10.5px] text-[var(--text-4)]">
              esc
            </kbd>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="h-[30px] flex items-center gap-2 pl-3 pr-1.5 rounded-[8px] border-0 bg-[var(--text-1)] text-[var(--bg-app)] text-[13px] font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer transition-opacity"
          >
            <span>{saving ? "Saving…" : "Save"}</span>
            <kbd className="font-mono text-[10.5px] text-[var(--bg-app)]/70 bg-black/[0.08] rounded-[4px] px-[5px] py-px">
              ⌘↵
            </kbd>
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
