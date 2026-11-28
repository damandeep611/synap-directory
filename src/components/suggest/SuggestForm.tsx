"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { createSuggestion } from "@/lib/actions/suggestions";

type SubmitState =
  | { kind: "idle" }
  | { kind: "submitted"; hasEmail: boolean }
  | { kind: "already_exists"; message: string };

export function SuggestForm() {
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [state, setState] = useState<SubmitState>({ kind: "idle" });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      const res = await createSuggestion({
        url,
        note,
        email,
        website,
      });

      if (!res.ok) {
        setError(res.error);
        return;
      }

      if (res.status === "already_exists") {
        setState({ kind: "already_exists", message: res.message });
      } else {
        setState({ kind: "submitted", hasEmail: Boolean(email.trim()) });
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setUrl("");
    setNote("");
    setEmail("");
    setWebsite("");
    setError(null);
    setState({ kind: "idle" });
  };

  if (state.kind !== "idle") {
    return (
      <div className="mt-7 p-6 rounded-[12px] bg-[var(--bg-card)] border border-[var(--border)] flex flex-col items-start gap-3">
        <div className="w-9 h-9 rounded-[9px] bg-[color-mix(in_srgb,var(--success)_14%,transparent)] text-[var(--success)] flex items-center justify-center">
          <CheckCircle2 size={18} strokeWidth={2} />
        </div>
        <h2 className="text-[16px] font-semibold text-[var(--text-1)]">
          {state.kind === "already_exists"
            ? state.message
            : "Thanks for the suggestion!"}
        </h2>
        <p className="text-[13.5px] leading-[1.5] text-[var(--text-3)]">
          {state.kind === "already_exists"
            ? "This link is already part of the library."
            : state.hasEmail
              ? "It's in the review queue. We'll email you if it gets added."
              : "It's in the review queue and will be reviewed soon."}
        </p>
        <div className="flex items-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={handleReset}
            className="h-[34px] px-3.5 rounded-[8px] bg-[var(--text-1)] text-[var(--bg-app)] text-[13px] font-medium hover:opacity-90 transition-opacity cursor-pointer"
          >
            Suggest another
          </button>
          <Link
            href="/library"
            className="h-[34px] px-3.5 rounded-[8px] border border-[var(--border-strong)] text-[13px] text-[var(--text-2)] hover:text-[var(--text-1)] hover:bg-[var(--bg-hover)] inline-flex items-center no-underline transition-colors"
          >
            Browse library
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-7 p-6 rounded-[12px] bg-[var(--bg-card)] border border-[var(--border)] flex flex-col gap-5 relative"
    >
      {/* Honeypot field — visually hidden from humans */}
      <div
        aria-hidden="true"
        className="absolute -left-[9999px] w-px h-px overflow-hidden"
      >
        <label htmlFor="suggest-website">Website</label>
        <input
          id="suggest-website"
          name="website"
          type="text"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="suggest-url"
          className="text-[13px] font-medium text-[var(--text-2)]"
        >
          URL <span className="text-[var(--danger)]">*</span>
        </label>
        <input
          id="suggest-url"
          name="url"
          type="url"
          required
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com"
          className="h-[36px] px-3 rounded-[8px] bg-[var(--bg-panel)] border border-[var(--border)] text-[13.5px] text-[var(--text-1)] placeholder:text-[var(--text-4)] font-mono outline-none transition-colors focus:border-[rgba(139,140,248,0.55)] focus:shadow-[0_0_0_3px_rgba(139,140,248,0.12)]"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="suggest-note"
            className="text-[13px] font-medium text-[var(--text-2)]"
          >
            Note
          </label>
          <span className="text-[11.5px] text-[var(--text-4)] tabular-nums">
            {note.length}/500
          </span>
        </div>
        <textarea
          id="suggest-note"
          name="note"
          rows={3}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Why is it useful? Which category would it fit?"
          className="p-3 rounded-[8px] bg-[var(--bg-panel)] border border-[var(--border)] text-[13.5px] text-[var(--text-1)] placeholder:text-[var(--text-4)] outline-none resize-y min-h-[84px] transition-colors focus:border-[rgba(139,140,248,0.55)] focus:shadow-[0_0_0_3px_rgba(139,140,248,0.12)]"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="suggest-email"
          className="text-[13px] font-medium text-[var(--text-2)]"
        >
          Email <span className="text-[var(--text-4)] font-normal">(optional)</span>
        </label>
        <input
          id="suggest-email"
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="h-[36px] px-3 rounded-[8px] bg-[var(--bg-panel)] border border-[var(--border)] text-[13.5px] text-[var(--text-1)] placeholder:text-[var(--text-4)] outline-none transition-colors focus:border-[rgba(139,140,248,0.55)] focus:shadow-[0_0_0_3px_rgba(139,140,248,0.12)]"
        />
        <p className="text-[12px] text-[var(--text-4)]">
          only used to tell you if it&apos;s added
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="px-3 py-2 rounded-[8px] bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--danger)_25%,transparent)] text-[13px] text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      <div className="flex items-center justify-end pt-1">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 h-[34px] px-4 rounded-[8px] bg-[var(--text-1)] text-[var(--bg-app)] text-[13px] font-medium hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              Sending…
            </>
          ) : (
            <>
              <Send size={14} strokeWidth={1.9} />
              Send suggestion
            </>
          )}
        </button>
      </div>
    </form>
  );
}
