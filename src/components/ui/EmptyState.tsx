import type { ReactNode } from "react";
import { Layers } from "lucide-react";
import { cn } from "@/lib/cn";

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/10 bg-white/[0.01] px-6 py-10 text-center",
        className,
      )}
    >
      <div className="text-zinc-600" aria-hidden>
        {icon ?? <Layers className="size-5" />}
      </div>
      <p className="text-[13px] font-medium text-zinc-300">{title}</p>
      {description && <p className="max-w-sm text-[13px] text-zinc-500">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
