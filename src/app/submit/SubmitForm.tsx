"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, FileText, Link as LinkIcon } from "lucide-react";
import toast from "react-hot-toast";
import { submitResource } from "@/actions/submissions";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { PillButton } from "@/components/ui/Pill";

type Kind = "link" | "prompt";

export default function SubmitForm() {
  const [kind, setKind] = useState<Kind>("link");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(formData: FormData) {
    setError(null);
    const value = (k: string) => String(formData.get(k) ?? "");
    const common = { title: value("title"), description: value("description"), contact: value("contact"), website: value("website") };
    const input =
      kind === "link"
        ? { kind, url: value("url"), ...common }
        : { kind, content: value("content"), ...common };

    startTransition(async () => {
      const res = await submitResource(input);
      if (res.success) {
        setDone(true);
        toast.success("Thanks! Your submission is in the review queue.");
      } else {
        setError(res.error);
      }
    });
  }

  if (done) {
    return (
      <div className="max-w-2xl rounded-xl border border-white/10 bg-surface p-6">
        <CheckCircle2 className="mb-3 size-6 text-emerald-400" aria-hidden />
        <h2 className="mb-1 text-[15px] font-semibold">Submission received</h2>
        <p className="mb-5 text-[13px] text-zinc-400">It will appear in the directory once it has been reviewed.</p>
        <Button onClick={() => setDone(false)}>Submit another</Button>
      </div>
    );
  }

  return (
    <form action={onSubmit} className="max-w-2xl space-y-5 rounded-xl border border-white/10 bg-surface p-5 sm:p-6" noValidate>
      <div className="flex gap-2" role="group" aria-label="What are you submitting?">
        <PillButton active={kind === "link"} onClick={() => setKind("link")}>
          <LinkIcon className="size-3.5" aria-hidden /> Link / tool
        </PillButton>
        <PillButton active={kind === "prompt"} onClick={() => setKind("prompt")}>
          <FileText className="size-3.5" aria-hidden /> Prompt
        </PillButton>
      </div>

      {kind === "link" && (
        <Field label="URL">
          {(id) => <Input id={id} name="url" type="url" required maxLength={2048} placeholder="https://…" />}
        </Field>
      )}

      <Field label="Title">{(id) => <Input id={id} name="title" required maxLength={120} />}</Field>

      <Field label="Description" hint={kind === "link" ? "Optional, max 500 characters" : "Max 300 characters"}>
        {(id) => <Input id={id} name="description" required={kind === "prompt"} maxLength={kind === "link" ? 500 : 300} />}
      </Field>

      {kind === "prompt" && (
        <Field label="Prompt (markdown)" hint="Max 20,000 characters">
          {(id) => <Textarea id={id} name="content" required rows={10} maxLength={20000} className="font-mono" />}
        </Field>
      )}

      <Field label="Your contact" hint="Optional: email or handle, only visible to the admin">
        {(id) => <Input id={id} name="contact" maxLength={120} autoComplete="email" />}
      </Field>

      {/* Honeypot: hidden from people, bots tend to fill it in. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-[13px] text-red-400">
          {error}
        </p>
      )}

      <Button type="submit" variant="primary" loading={pending}>
        Submit for review
      </Button>
    </form>
  );
}
