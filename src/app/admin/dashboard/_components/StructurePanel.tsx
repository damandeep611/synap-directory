"use client";

import { useState } from "react";
import Image from "next/image";
import { FolderTree, Layers, Trash2, Upload } from "lucide-react";
import toast from "react-hot-toast";
import { createCategory, createSidebarSection } from "@/actions/structure";
import { uploadImage } from "@/actions/upload";
import { Button, IconButton } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { CATEGORY_ICON_NAMES, resolveCategoryIcon } from "@/lib/icons";
import { isCloudinaryUrl } from "@/lib/url";
import { cn } from "@/lib/cn";
import type { SectionDTO } from "@/lib/types";
import DeleteStructureDialog, { type DeleteTarget } from "./DeleteStructureDialog";
import { useRunAction } from "./useRunAction";

export default function StructurePanel({ sections }: { sections: SectionDTO[] }) {
  const [target, setTarget] = useState<DeleteTarget | null>(null);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <SectionManager sections={sections} onDelete={setTarget} />
      <CategoryManager sections={sections} onDelete={setTarget} />
      {target && <DeleteStructureDialog key={`${target.type}-${target.id}`} target={target} onClose={() => setTarget(null)} />}
    </div>
  );
}

function Panel({ title, icon, children, className }: { title: string; icon: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border border-white/10 bg-surface p-5", className)}>
      <h2 className="mb-5 flex items-center gap-2 text-[15px] font-semibold">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}

function SectionManager({ sections, onDelete }: { sections: SectionDTO[]; onDelete: (t: DeleteTarget) => void }) {
  const [title, setTitle] = useState("");
  const { pending, run } = useRunAction();

  return (
    <Panel title="Sidebar sections" icon={<Layers className="size-4 text-amber-400" aria-hidden />}>
      <form
        className="mb-5 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          run(() => createSidebarSection({ title, sortOrder: sections.length + 1 }), "Section created", () => setTitle(""));
        }}
      >
        <Field label="New section title">
          {(id) => <Input id={id} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Directory" maxLength={60} />}
        </Field>
        <Button type="submit" className="w-full" loading={pending} disabled={!title.trim()}>
          Create section
        </Button>
      </form>

      <ul className="space-y-1.5">
        {sections.map((s) => {
          const itemCount = s.categories.reduce((n, c) => n + c.count, 0);
          return (
            <li key={s.id} className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-2">
              <span className="text-[13px] font-medium">
                {s.title} <span className="text-zinc-500">· {s.categories.length}</span>
              </span>
              <IconButton
                label={`Delete section ${s.title}`}
                className="hover:text-red-400"
                onClick={() =>
                  onDelete({ type: "section", id: s.id, name: s.title, itemCount, categoryCount: s.categories.length })
                }
              >
                <Trash2 className="size-3.5" />
              </IconButton>
            </li>
          );
        })}
        {sections.length === 0 && <li className="text-[13px] text-zinc-500">No sections yet.</li>}
      </ul>
    </Panel>
  );
}

function CategoryManager({ sections, onDelete }: { sections: SectionDTO[]; onDelete: (t: DeleteTarget) => void }) {
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");
  const [name, setName] = useState("");
  const [iconName, setIconName] = useState("");
  const [iconUrl, setIconUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const { pending, run } = useRunAction();

  const effectiveSectionId = sections.some((s) => s.id === sectionId) ? sectionId : (sections[0]?.id ?? "");

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    const res = await uploadImage(fd);
    setUploading(false);
    if (res.success) {
      setIconUrl(res.data.url);
      setIconName("");
      toast.success("Icon uploaded");
    } else {
      toast.error(res.error);
    }
    e.target.value = "";
  }

  return (
    <Panel title="Categories" icon={<FolderTree className="size-4 text-amber-400" aria-hidden />} className="lg:col-span-2">
      <form
        className="mb-6 grid grid-cols-1 gap-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 md:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim() || !effectiveSectionId) return;
          run(
            () =>
              createCategory({
                name,
                sectionId: effectiveSectionId,
                iconUrl: iconUrl || undefined,
                iconName: iconName || undefined,
              }),
            "Category created",
            () => {
              setName("");
              setIconName("");
              setIconUrl("");
            },
          );
        }}
      >
        <Field label="Parent section">
          {(id) => (
            <Select id={id} value={effectiveSectionId} onChange={(e) => setSectionId(e.target.value)} disabled={sections.length === 0}>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Category name">
          {(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Web3 Tools" maxLength={60} />}
        </Field>

        <div className="space-y-2 md:col-span-2">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-500">Icon</p>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Category icon">
            {CATEGORY_ICON_NAMES.map((n) => {
              const Icon = resolveCategoryIcon(n);
              const active = iconName === n && !iconUrl;
              return (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={n}
                  title={n}
                  onClick={() => {
                    setIconName(n);
                    setIconUrl("");
                  }}
                  className={cn(
                    "flex size-8 items-center justify-center rounded-lg border transition-colors",
                    active ? "border-amber-400/40 bg-amber-500/15 text-amber-300" : "border-white/[0.06] text-zinc-400 hover:border-white/20 hover:text-white",
                  )}
                >
                  <Icon className="size-3.5" />
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-3 pt-1">
            {isCloudinaryUrl(iconUrl) && (
              <span className="relative size-8 overflow-hidden rounded-lg border border-white/10">
                <Image src={iconUrl} alt="Uploaded icon" fill sizes="32px" className="object-contain" />
              </span>
            )}
            <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/[0.08] bg-zinc-900/90 px-3 text-[13px] text-zinc-200 hover:border-white/20">
              <Upload className="size-3.5" aria-hidden /> {uploading ? "Uploading…" : "Or upload an image"}
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" className="sr-only" onChange={onUpload} disabled={uploading} />
            </label>
          </div>
        </div>

        <div className="md:col-span-2">
          <Button type="submit" variant="primary" className="w-full" loading={pending} disabled={!name.trim() || !effectiveSectionId}>
            Add category to {sections.find((s) => s.id === effectiveSectionId)?.title ?? "section"}
          </Button>
        </div>
      </form>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {sections.map((section) => (
          <div key={section.id} className="rounded-xl border border-white/[0.06] p-4">
            <h3 className="mb-3 border-b border-white/[0.06] pb-2 text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-500">
              {section.title}
            </h3>
            {section.categories.length === 0 ? (
              <p className="text-[13px] text-zinc-500">No categories yet.</p>
            ) : (
              <ul className="space-y-1">
                {section.categories.map((cat) => {
                  const Icon = resolveCategoryIcon(cat.iconName);
                  return (
                    <li key={cat.id} className="flex items-center justify-between rounded-md px-2 py-1.5 text-[13px] text-zinc-200 hover:bg-white/[0.03]">
                      <span className="flex items-center gap-2.5">
                        <span className="relative flex size-6 items-center justify-center overflow-hidden rounded-md border border-white/[0.06] bg-white/5">
                          {isCloudinaryUrl(cat.iconUrl) ? (
                            <Image src={cat.iconUrl} alt="" fill sizes="24px" className="object-contain p-1" />
                          ) : (
                            <Icon className="size-3 text-zinc-400" aria-hidden />
                          )}
                        </span>
                        {cat.name}
                        <span className="text-zinc-500">{cat.count}</span>
                      </span>
                      <IconButton
                        label={`Delete category ${cat.name}`}
                        className="hover:text-red-400"
                        onClick={() => onDelete({ type: "category", id: cat.id, name: cat.name, itemCount: cat.count })}
                      >
                        <Trash2 className="size-3.5" />
                      </IconButton>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ))}
      </div>
    </Panel>
  );
}
