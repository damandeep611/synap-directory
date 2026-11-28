"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Lock, Type } from "lucide-react";
import { DynamicIcon } from "@/components/shell/DynamicIcon";
import { extractPromptVars } from "@/lib/prompt-vars";
import type { PromptItem } from "@/lib/queries/prompts";

type PromptCardProps = {
  prompt: PromptItem;
  selected: boolean;
  onOpen: (id: string) => void;
  onQuickCopy: (prompt: PromptItem) => void;
};

export function PromptCard({
  prompt,
  selected,
  onOpen,
  onQuickCopy,
}: PromptCardProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const groupColor = prompt.groupColor || "var(--cat-gray)";
  const varsCount = extractPromptVars(prompt.content).length;
  const blanksLabel =
    varsCount === 0
      ? "No blanks"
      : `${varsCount} ${varsCount === 1 ? "blank" : "blanks"}`;

  const previewLines = prompt.content.split("\n").slice(0, 4).join("\n");

  const handleCopyClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCopied(true);
    onQuickCopy(prompt);
  };

  return (
    <article
      className={`group flex flex-col gap-3 p-4 rounded-[14px] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] border transition-[background-color,border-color,transform,box-shadow] duration-200 ease-[cubic-bezier(.2,.8,.2,1)] hover:-translate-y-0.5 ${
        selected
          ? "border-[rgba(139,140,248,0.55)] shadow-[0_0_0_3px_rgba(139,140,248,0.12)]"
          : "border-[var(--border)]"
      }`}
    >
      {/* Top row: group tile + group name + quick copy */}
      <div className="flex items-center gap-2">
        <span
          className="w-[26px] h-[26px] rounded-[7px] flex items-center justify-center shrink-0"
          style={{
            color: groupColor,
            backgroundColor: `color-mix(in srgb, ${groupColor} 12%, transparent)`,
          }}
        >
          <DynamicIcon
            name={prompt.groupIcon ?? "sparkles"}
            size={14}
            strokeWidth={1.9}
          />
        </span>

        <span className="flex-1 min-w-0 truncate text-[12.5px] text-[var(--text-3)]">
          {prompt.groupName}
        </span>

        <button
          type="button"
          aria-label="Copy prompt"
          onClick={handleCopyClick}
          className={`w-[30px] h-[30px] flex items-center justify-center rounded-[8px] border-0 bg-transparent hover:bg-white/[0.07] transition-colors cursor-pointer ${
            copied ? "text-[var(--success)]" : "text-[var(--text-2)]"
          }`}
        >
          {copied ? (
            <Check size={14} strokeWidth={2.4} />
          ) : (
            <Copy size={14} strokeWidth={1.9} />
          )}
        </button>
      </div>

      {/* Clickable body */}
      <button
        type="button"
        onClick={() => onOpen(prompt.id)}
        className="flex flex-col gap-2.5 p-0 border-0 bg-transparent text-left cursor-pointer focus-visible:rounded-[8px]"
      >
        <div className="flex flex-col gap-1">
          <h2 className="m-0 text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-1)] leading-snug">
            {prompt.title}
          </h2>
          {prompt.description && (
            <p className="m-0 text-[13px] leading-[1.45] text-[var(--text-2)] line-clamp-2">
              {prompt.description}
            </p>
          )}
        </div>

        <div
          className="w-full h-[66px] overflow-hidden px-3 py-2.5 rounded-[8px] bg-[var(--bg-inset)] border border-white/[0.05] font-mono text-[11.5px] leading-[1.6] text-[var(--text-3)] whitespace-pre-wrap break-words"
          style={{
            WebkitMaskImage: "linear-gradient(#000 55%, transparent)",
            maskImage: "linear-gradient(#000 55%, transparent)",
          }}
        >
          {previewLines}
        </div>
      </button>

      {/* Footer */}
      <div className="flex items-center gap-2.5 text-[12px] text-[var(--text-3)]">
        <span className="flex items-center gap-1.5">
          <Type size={12} strokeWidth={2} />
          <span>{blanksLabel}</span>
        </span>
        <span>Copied {prompt.copyCount}×</span>
        <span className="flex-1" />
        {prompt.visibility === "pro" ? (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] bg-[var(--accent-soft)] text-[var(--accent-text)] text-[11px] font-medium">
            <Lock size={10} strokeWidth={2} />
            Pro
          </span>
        ) : prompt.domain ? (
          <span className="truncate max-w-[110px]">{prompt.domain}</span>
        ) : null}
      </div>
    </article>
  );
}
