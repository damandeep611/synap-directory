"use client";

import Link from "next/link";
import { ExternalLink, Info } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Thumbnail } from "@/components/library/Thumbnail";
import { DynamicIcon } from "@/components/shell/DynamicIcon";
import type { HybridSearchItem } from "@/lib/search";

const EASE = [0.2, 0.8, 0.2, 1] as const;

type SearchResultCardProps = {
  item: HybridSearchItem;
  why: string | null;
  index: number;
  onOpen: (item: HybridSearchItem) => void;
};

export function SearchResultCard({
  item,
  why,
  index,
  onOpen,
}: SearchResultCardProps) {
  const reduceMotion = useReducedMotion();
  const detailHref =
    item.hasContent || !item.url
      ? `/prompts?p=${encodeURIComponent(item.id)}`
      : `/library?b=${encodeURIComponent(item.id)}`;
  const bodyText = why || item.description;
  const breadcrumb = item.categoryBreadcrumb
    ? item.categoryBreadcrumb.replaceAll(" / ", " › ")
    : null;

  return (
    <motion.article
      initial={reduceMotion ? false : { opacity: 0, y: 10, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={
        reduceMotion
          ? { duration: 0 }
          : { duration: 0.42, ease: EASE, delay: 0.06 + index * 0.055 }
      }
      className="group relative flex gap-3.5 p-3 rounded-[14px] min-h-[126px] bg-[var(--bg-card)] border border-[var(--border)] hover:bg-[var(--bg-card-hover)] hover:border-[var(--border-strong)] hover:-translate-y-0.5 transition-[background-color,border-color,transform] duration-200"
    >
      <button
        type="button"
        onClick={() => onOpen(item)}
        aria-label={`Open ${item.title}`}
        className="absolute inset-0 z-0 rounded-[14px] bg-transparent border-0 p-0 cursor-pointer"
      />

      <div className="relative z-10 pointer-events-none w-[84px] h-[63px] sm:w-[104px] sm:h-[78px] shrink-0 rounded-[9px] overflow-hidden">
        <Thumbnail
          title={item.title}
          imageUrl={item.imageUrl}
          heightClass="h-full"
          className="!rounded-[9px]"
        />
      </div>

      <div className="relative z-10 pointer-events-none flex-1 min-w-0 flex flex-col gap-[5px]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[14.5px] font-medium text-[var(--text-1)] truncate">
            {item.title}
          </span>
          {item.visibility === "pro" && (
            <span className="shrink-0 text-[10.5px] font-semibold px-1.5 py-px rounded-[4px] bg-[var(--accent-soft)] text-[var(--accent-text)]">
              PRO
            </span>
          )}
          <span className="flex-1" />
          <div className="pointer-events-auto flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150">
            <Link
              href={detailHref}
              aria-label={`Details for ${item.title}`}
              title="View details"
              className="w-[26px] h-[26px] rounded-[7px] flex items-center justify-center text-[var(--text-3)] hover:text-[var(--text-1)] hover:bg-white/[0.08] transition-colors"
            >
              <Info size={14} strokeWidth={1.8} />
            </Link>
            {item.url && !item.hasContent && (
              <button
                type="button"
                onClick={() => onOpen(item)}
                aria-label={`Open ${item.title} in new tab`}
                title="Open site"
                className="w-[26px] h-[26px] rounded-[7px] flex items-center justify-center text-[var(--text-3)] hover:text-[var(--text-1)] hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <ExternalLink size={14} strokeWidth={1.8} />
              </button>
            )}
          </div>
        </div>

        <span className="text-[12.5px] text-[var(--text-3)] truncate">
          {item.kindName}
          {item.domain ? ` · ${item.domain}` : ""}
        </span>

        {bodyText && (
          <p className="m-0 text-[13.5px] leading-[1.5] text-[var(--text-body)] line-clamp-3">
            {bodyText}
          </p>
        )}

        {breadcrumb && (
          <span className="mt-auto pt-1.5 flex items-center gap-1.5 text-[12px] text-[var(--text-3)] min-w-0">
            <DynamicIcon
              name={item.categoryIcon}
              size={12}
              strokeWidth={1.9}
              style={{ color: item.categoryColor ?? "var(--text-3)" }}
              className="shrink-0"
            />
            <span className="truncate">{breadcrumb}</span>
          </span>
        )}
      </div>
    </motion.article>
  );
}
