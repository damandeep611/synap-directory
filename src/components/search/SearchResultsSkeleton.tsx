"use client";

import { Sparkles } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

type SearchResultsSkeletonProps = {
  showExplain: boolean;
};

export function SearchResultsSkeleton({
  showExplain,
}: SearchResultsSkeletonProps) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.section
      aria-label="Searching"
      aria-busy="true"
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduceMotion ? 0 : 0.3 }}
      className="max-w-[1080px] mx-auto mt-7 flex flex-col gap-4"
    >
      <div className="flex items-center gap-2.5 h-7">
        <span className="skeleton w-[150px] h-3.5 rounded-[5px]" />
        <span className="skeleton w-[110px] h-3 rounded-[5px]" />
      </div>

      {showExplain && (
        <div className="bg-[var(--bg-card)] border border-[color-mix(in_srgb,var(--accent)_18%,transparent)] rounded-[14px] px-[18px] py-4 flex flex-col gap-2.5">
          <div className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--accent-text)]">
            <Sparkles size={13} strokeWidth={2} />
            <span>devbin&apos;s take</span>
          </div>
          <span className="skeleton w-[92%] h-[13px] rounded-[5px]" />
          <span className="skeleton w-[74%] h-[13px] rounded-[5px]" />
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            style={{ opacity: 1 - i * 0.1 }}
            className="flex gap-3.5 p-3 rounded-[14px] min-h-[126px] bg-[var(--bg-card)] border border-[var(--border)]"
          >
            <span className="skeleton w-[84px] h-[63px] sm:w-[104px] sm:h-[78px] shrink-0 rounded-[9px]" />
            <div className="flex-1 min-w-0 flex flex-col gap-[9px] pt-[3px]">
              <span className="skeleton w-[46%] h-[13px] rounded-[5px]" />
              <span className="skeleton w-[92%] h-[11px] rounded-[5px]" />
              <span className="skeleton w-[78%] h-[11px] rounded-[5px]" />
              <span className="skeleton w-[38%] h-[10px] rounded-[5px] mt-1" />
            </div>
          </div>
        ))}
      </div>
    </motion.section>
  );
}
