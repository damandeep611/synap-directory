import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** The one page header used on every route: small eyebrow, 30px title, muted subtitle, optional actions. */
export function PageHeader({
  title,
  eyebrow,
  description,
  actions,
  className,
}: {
  title: string;
  eyebrow?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-4 px-4 pb-6 pt-8 sm:px-6 md:flex-row md:items-end md:justify-between", className)}>
      <div className="min-w-0 space-y-2">
        {eyebrow && (
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-500">{eyebrow}</p>
        )}
        <h1 className="text-3xl font-semibold tracking-tight text-white break-words">{title}</h1>
        {description && <p className="max-w-2xl text-[13px] leading-relaxed text-zinc-400">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
