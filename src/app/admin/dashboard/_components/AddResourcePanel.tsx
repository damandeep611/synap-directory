"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { AlertTriangle, ArrowRight, FileText, LayoutGrid, Link as LinkIcon, Plus, Search, X } from "lucide-react";
import toast from "react-hot-toast";
import { createTag, fetchUrlMetadata, getTags, saveBookmark } from "@/actions/bookmarks";
import { createMarkdownPost } from "@/actions/markdown-posts";
import { uploadImage } from "@/actions/upload";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { PillButton } from "@/components/ui/Pill";
import { isCloudinaryUrl } from "@/lib/url";
import type { SectionDTO, TagDTO } from "@/lib/types";
import CategorySelect from "./CategorySelect";
import TagManager from "./TagManager";

type Mode = "link" | "post";
type LinkKind = "tool" | "article";

export default function AddResourcePanel({ sections }: { sections: SectionDTO[] }) {
  const [mode, setMode] = useState<Mode>("link");

  return (
    <section className="rounded-xl border border-white/10 bg-surface p-5 sm:p-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          <Plus className="size-4 text-amber-400" aria-hidden /> Add resource
        </h2>
        <div className="flex gap-2" role="group" aria-label="Resource type">
          <PillButton compact active={mode === "link"} onClick={() => setMode("link")}>
            <LinkIcon className="size-3" aria-hidden /> Link / Article
          </PillButton>
          <PillButton compact active={mode === "post"} onClick={() => setMode("post")}>
            <FileText className="size-3" aria-hidden /> Prompt
          </PillButton>
        </div>
      </div>
      {mode === "link" ? <LinkForm sections={sections} /> : <PostForm />}
    </section>
  );
}

// ---------- Link / article ----------

function LinkForm({ sections }: { sections: SectionDTO[] }) {
  const [step, setStep] = useState<"input" | "details">("input");
  const [url, setUrl] = useState("");
  const [duplicate, setDuplicate] = useState<{ title: string; inRecycleBin: boolean } | null>(null);
  const [kind, setKind] = useState<LinkKind>("tool");
  const [categoryId, setCategoryId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [tags, setTags] = useState<TagDTO[]>([]);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [analyzing, startAnalyze] = useTransition();
  const [saving, startSave] = useTransition();

  function changeCategory(id: string) {
    setCategoryId(id);
    setTagIds([]);
    setTags([]);
    if (!id) return;
    getTags(id).then((res) => {
      if (res.success) setTags(res.data);
    });
  }

  function reset() {
    setStep("input");
    setUrl("");
    setDuplicate(null);
    setTitle("");
    setDescription("");
    setImageUrl("");
    setTagIds([]);
  }

  function analyze(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    startAnalyze(async () => {
      const res = await fetchUrlMetadata({ url });
      if (!res.success) {
        toast.error(res.error);
        setDuplicate(null);
        setStep("details");
        return;
      }
      if (res.data.duplicate) {
        setDuplicate(res.data.duplicate);
        return;
      }
      setDuplicate(null);
      setTitle(res.data.title);
      setDescription(res.data.description);
      setImageUrl(res.data.imageUrl);
      setStep("details");
    });
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!categoryId) {
      toast.error("Pick a category");
      return;
    }
    startSave(async () => {
      const res = await saveBookmark({ url, kind, categoryId, title, description, imageUrl, tagIds });
      if (res.success) {
        toast.success("Resource added");
        reset();
      } else {
        toast.error(res.error);
      }
    });
  }

  async function onCreateTag(name: string) {
    if (!categoryId) return;
    const res = await createTag({ name, categoryId });
    if (res.success) {
      setTags((prev) => [...prev, res.data].sort((a, b) => a.name.localeCompare(b.name)));
      setTagIds((prev) => [...prev, res.data.id]);
    } else {
      toast.error(res.error);
    }
  }

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const id = toast.loading("Uploading image…");
    const fd = new FormData();
    fd.append("file", file);
    const res = await uploadImage(fd);
    if (res.success) {
      setImageUrl(res.data.url);
      toast.success("Image uploaded", { id });
    } else {
      toast.error(res.error, { id });
    }
    e.target.value = "";
  }

  if (step === "input") {
    return (
      <form onSubmit={analyze} className="space-y-4">
        <Field label="Source URL">
          {(id) => (
            <Input
              id={id}
              type="url"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setDuplicate(null);
              }}
              placeholder="https://…"
              maxLength={2048}
            />
          )}
        </Field>

        {duplicate && (
          <div role="alert" className="flex gap-3 rounded-lg border border-amber-400/25 bg-amber-500/10 p-3 text-[13px] text-amber-200">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>
              This link is already saved as <strong>&ldquo;{duplicate.title}&rdquo;</strong>
              {duplicate.inRecycleBin ? ". It's in the Recycle Bin, restore it from there." : "."}
            </p>
          </div>
        )}

        <Button type="submit" variant="primary" className="w-full" loading={analyzing} disabled={!url.trim()}>
          {!analyzing && <Search className="size-4" aria-hidden />} Analyze link
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
        <span className="truncate text-[13px] text-zinc-400">{url}</span>
        <Button size="sm" variant="ghost" onClick={reset}>
          <X className="size-3.5" aria-hidden /> Cancel
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Category">
              {(id) => <CategorySelect id={id} sections={sections} value={categoryId} onChange={changeCategory} />}
            </Field>
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-500">Type</p>
              <div className="flex gap-2" role="group" aria-label="Link type">
                <PillButton active={kind === "tool"} onClick={() => setKind("tool")}>
                  Tool / link
                </PillButton>
                <PillButton active={kind === "article"} onClick={() => setKind("article")}>
                  Article
                </PillButton>
              </div>
            </div>
          </div>

          <Field label="Title">
            {(id) => <Input id={id} value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} />}
          </Field>
          <Field label="Description">
            {(id) => <Textarea id={id} value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={1000} />}
          </Field>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-500">Image</p>
              <label className="flex cursor-pointer items-center gap-1 text-[12px] font-medium text-amber-300 hover:text-amber-200">
                <Plus className="size-3" aria-hidden /> Upload custom
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" className="sr-only" onChange={onUpload} />
              </label>
            </div>
            <div className="relative aspect-video w-full max-w-md overflow-hidden rounded-xl border border-white/10 bg-black/50">
              {isCloudinaryUrl(imageUrl) ? (
                <Image src={imageUrl} alt="Preview" fill sizes="448px" className="object-cover" />
              ) : (
                <div className="flex h-full flex-col items-center justify-center text-zinc-600">
                  <LayoutGrid className="mb-2 size-6" aria-hidden />
                  <span className="text-[12px]">No image</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <TagManager
          availableTags={tags}
          selectedTagIds={tagIds}
          onToggleTag={(id) => setTagIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))}
          onCreateTag={onCreateTag}
          disabled={!categoryId}
        />
      </div>

      <Button type="submit" variant="primary" className="w-full" loading={saving}>
        {!saving && <ArrowRight className="size-4" aria-hidden />} Save resource
      </Button>
    </form>
  );
}

// ---------- Prompt / markdown post ----------

function PostForm() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [saving, startSave] = useTransition();

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        startSave(async () => {
          const res = await createMarkdownPost({ title, description, content });
          if (res.success) {
            toast.success("Prompt published");
            setTitle("");
            setDescription("");
            setContent("");
          } else {
            toast.error(res.error);
          }
        });
      }}
    >
      <p className="text-[13px] text-zinc-500">Prompts appear on the Prompt Base page only.</p>
      <Field label="Title">
        {(id) => <Input id={id} value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} />}
      </Field>
      <Field label="Description">
        {(id) => <Input id={id} value={description} onChange={(e) => setDescription(e.target.value)} required maxLength={500} />}
      </Field>
      <Field label="Content (markdown)">
        {(id) => (
          <Textarea
            id={id}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            required
            rows={12}
            maxLength={50000}
            className="font-mono"
          />
        )}
      </Field>
      <Button type="submit" variant="primary" className="w-full" loading={saving}>
        {!saving && <ArrowRight className="size-4" aria-hidden />} Publish prompt
      </Button>
    </form>
  );
}
