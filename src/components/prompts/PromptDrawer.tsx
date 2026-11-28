"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, X } from "lucide-react";
import { useQuickAdd } from "@/components/admin/QuickAddProvider";
import { DynamicIcon } from "@/components/shell/DynamicIcon";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import {
  extractPromptVars,
  segmentPromptContent,
  substitutePromptContent,
} from "@/lib/prompt-vars";
import type { PromptItem } from "@/lib/queries/prompts";

type PromptDrawerProps = {
  prompt: PromptItem | null;
  values: Record<string, string>;
  isAdmin: boolean;
  onChangeValue: (varName: string, value: string) => void;
  onCopy: (prompt: PromptItem, substitutedText: string) => void;
  onClose: () => void;
};

type DrawerBodyProps = {
  prompt: PromptItem;
  values: Record<string, string>;
  isAdmin: boolean;
  onChangeValue: (varName: string, value: string) => void;
  onCopy: (prompt: PromptItem, substitutedText: string) => void;
  onClose: () => void;
};

function PromptDrawerBody({
  prompt,
  values,
  isAdmin,
  onChangeValue,
  onCopy,
  onClose,
}: DrawerBodyProps) {
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const quickAdd = useQuickAdd();

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const vars = extractPromptVars(prompt.content);
  const segments = segmentPromptContent(prompt.content, values);
  const missingCount = vars.filter((v) => !values[v]?.trim()).length;
  const fillNote =
    missingCount > 0
      ? `${missingCount} ${missingCount === 1 ? "blank" : "blanks"} left`
      : "Ready to paste";

  const handleCopy = () => {
    const text = substitutePromptContent(prompt.content, values);
    setCopied(true);
    onCopy(prompt, text);
  };

  // Escape closes; Cmd/Ctrl+C copies when drawer is focused and no text is selected
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "c") {
        const selection = window.getSelection()?.toString() ?? "";
        if (selection.length > 0) return;
        const activeEl = document.activeElement;
        if (
          containerRef.current &&
          activeEl &&
          !containerRef.current.contains(activeEl) &&
          activeEl !== document.body
        ) {
          return;
        }
        e.preventDefault();
        const text = substitutePromptContent(prompt.content, values);
        setCopied(true);
        onCopy(prompt, text);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, onCopy, prompt, values]);

  const groupColor = prompt.groupColor || "var(--cat-gray)";

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      className="flex flex-col h-full outline-none"
    >
      {/* Header */}
      <header className="flex items-start gap-3 px-[22px] pt-[22px] pb-4 shrink-0">
        <span
          className="w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0"
          style={{
            color: groupColor,
            backgroundColor: `color-mix(in srgb, ${groupColor} 12%, transparent)`,
          }}
        >
          <DynamicIcon
            name={prompt.groupIcon ?? "sparkles"}
            size={17}
            strokeWidth={1.9}
          />
        </span>

        <div className="flex-1 min-w-0 flex flex-col gap-1">
          <h2 className="m-0 text-[17px] font-semibold tracking-[-0.015em] text-[var(--text-1)] leading-snug">
            {prompt.title}
          </h2>
          <span className="text-[12.5px] text-[var(--text-3)]">
            {prompt.groupName} · copied {prompt.copyCount}×
          </span>
        </div>

        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="w-[30px] h-[30px] flex items-center justify-center rounded-[8px] border-0 bg-transparent text-[var(--text-2)] hover:bg-white/[0.07] transition-colors cursor-pointer shrink-0"
        >
          <X size={15} strokeWidth={2} />
        </button>
      </header>

      {/* Body */}
      <div className="flex-1 overflow-y-auto custom-scrollbar px-[22px] pb-[18px] flex flex-col gap-[18px]">
        {vars.length > 0 && (
          <div className="flex flex-col gap-2.5 p-3.5 rounded-[12px] bg-[var(--bg-raised)] border border-white/[0.06]">
            <span className="text-[12.5px] font-medium text-[var(--text-1)]">
              Fill in the blanks
            </span>
            {vars.map((varName) => (
              <label key={varName} className="flex flex-col gap-1.5">
                <span className="font-mono text-[11.5px] text-[var(--accent-text)]">
                  {`{{${varName}}}`}
                </span>
                <input
                  type="text"
                  value={values[varName] ?? ""}
                  onChange={(e) => onChangeValue(varName, e.target.value)}
                  placeholder={`Enter ${varName.replace(/_/g, " ")}`}
                  className="h-[34px] px-2.5 bg-[var(--bg-panel)] border border-white/[0.1] rounded-[8px] text-[var(--text-1)] placeholder:text-[var(--text-4)] text-[13.5px] outline-none focus:border-[rgba(139,140,248,0.55)] focus:shadow-[0_0_0_3px_rgba(139,140,248,0.12)]"
                />
              </label>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-2">
          <span className="text-[12.5px] font-medium text-[var(--text-1)]">
            Preview
          </span>
          <pre className="m-0 p-[14px_16px] rounded-[12px] bg-[var(--bg-inset)] border border-white/[0.06] font-mono text-[12.5px] leading-[1.75] text-[var(--text-2)] whitespace-pre-wrap break-words">
            {segments.map((seg, i) => {
              if (seg.type === "filled") {
                return (
                  <span
                    key={i}
                    className="text-[var(--text-1)] bg-[rgba(139,140,248,0.18)] rounded-[4px] px-[3px] py-[1px]"
                  >
                    {seg.text}
                  </span>
                );
              }
              if (seg.type === "empty") {
                return (
                  <span
                    key={i}
                    className="text-[var(--accent-text)] border border-dashed border-[rgba(139,140,248,0.5)] rounded-[4px] px-[3px]"
                  >
                    {seg.text}
                  </span>
                );
              }
              return <span key={i}>{seg.text}</span>;
            })}
          </pre>
        </div>
      </div>

      {/* Footer */}
      <footer className="flex items-center gap-2 px-[22px] py-3.5 border-t border-[var(--border)] shrink-0">
        {isAdmin && (
          <button
            type="button"
            onClick={() => void quickAdd?.openEditById(prompt.id)}
            className="h-[34px] px-3 rounded-[9px] border border-white/[0.1] bg-transparent text-[var(--text-2)] hover:bg-white/[0.07] hover:text-[var(--text-1)] text-[13px] cursor-pointer transition-colors"
          >
            Edit
          </button>
        )}

        <span className="flex-1 text-[12px] text-[var(--text-4)]">
          {fillNote}
        </span>

        <button
          type="button"
          onClick={handleCopy}
          className={`flex items-center gap-2 h-[34px] pl-3.5 pr-3 rounded-[9px] border-0 text-[13.5px] font-medium cursor-pointer transition-colors ${
            copied
              ? "bg-[var(--success)] text-[var(--bg-app)]"
              : "bg-[var(--text-1)] text-[var(--bg-app)] hover:opacity-90"
          }`}
        >
          {copied ? (
            <Check size={14} strokeWidth={2.4} />
          ) : (
            <Copy size={14} strokeWidth={2.1} />
          )}
          <span>{copied ? "Copied" : "Copy prompt"}</span>
          <kbd className="font-mono text-[10.5px] opacity-60">⌘C</kbd>
        </button>
      </footer>
    </div>
  );
}

export function PromptDrawer({
  prompt,
  values,
  isAdmin,
  onChangeValue,
  onCopy,
  onClose,
}: PromptDrawerProps) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 899px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  if (!prompt) return null;

  if (isMobile) {
    return (
      <Sheet open={true} onOpenChange={(open) => !open && onClose()}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="h-[85vh] p-0 bg-[var(--bg-dialog)] border-t border-white/[0.08] rounded-t-[16px] flex flex-col gap-0"
        >
          <SheetTitle className="sr-only">{prompt.title}</SheetTitle>
          <PromptDrawerBody
            key={prompt.id}
            prompt={prompt}
            values={values}
            isAdmin={isAdmin}
            onChangeValue={onChangeValue}
            onCopy={onCopy}
            onClose={onClose}
          />
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <aside
      aria-label="Prompt details"
      className="hidden min-[900px]:block absolute top-0 right-0 bottom-0 w-[500px] max-w-full z-20"
    >
      <div className="sticky top-0 h-[calc(100vh-18px)] bg-[var(--bg-dialog)] border-l border-white/[0.08] shadow-[-24px_0_60px_-20px_rgba(0,0,0,0.6)] flex flex-col">
        <PromptDrawerBody
          key={prompt.id}
          prompt={prompt}
          values={values}
          isAdmin={isAdmin}
          onChangeValue={onChangeValue}
          onCopy={onCopy}
          onClose={onClose}
        />
      </div>
    </aside>
  );
}
