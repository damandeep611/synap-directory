import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

/** The filter/tab pill from the redesign (CategoryTabs). One definition for every pill in the app. */
export function pillClass(active: boolean, compact = false) {
  return cn(
    "inline-flex shrink-0 items-center gap-1.5 rounded-full border font-medium transition-colors",
    compact ? "px-3 py-1 text-[12px]" : "px-3.5 py-1.5 text-[13px]",
    active
      ? "border-white bg-white font-semibold text-zinc-950 shadow-sm"
      : "border-white/[0.08] bg-zinc-900/90 text-zinc-400 hover:border-white/20 hover:bg-zinc-800 hover:text-white",
  );
}

export function PillLink({
  href,
  active,
  compact,
  children,
}: {
  href: string;
  active: boolean;
  compact?: boolean;
  children: ReactNode;
}) {
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={pillClass(active, compact)}>
      {children}
    </Link>
  );
}

export function PillButton({
  active,
  compact,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { active: boolean; compact?: boolean }) {
  return <button type="button" aria-pressed={active} className={cn(pillClass(active, compact), className)} {...props} />;
}
