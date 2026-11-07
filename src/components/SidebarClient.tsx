"use client";

import { useEffect, useState, useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, Compass, Menu, Send, ShieldAlert, Terminal, X, Zap } from "lucide-react";
import { resolveCategoryIcon } from "@/lib/icons";
import { isCloudinaryUrl } from "@/lib/url";
import { cn } from "@/lib/cn";
import type { SectionDTO } from "@/lib/types";

// Accent palette for the active category icon badge only.
const ACCENT_COLORS = [
  "bg-amber-500/20 text-amber-400 border-amber-500/30",
  "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  "bg-violet-500/20 text-violet-400 border-violet-500/30",
  "bg-rose-500/20 text-rose-400 border-rose-500/30",
  "bg-orange-500/20 text-orange-400 border-orange-500/30",
];

function accentFor(key: string) {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = ((hash << 5) - hash + key.charCodeAt(i)) | 0;
  return ACCENT_COLORS[Math.abs(hash) % ACCENT_COLORS.length];
}

const COLLAPSE_KEY = "synap:sidebar-collapsed";
const COLLAPSE_EVENT = "synap:sidebar-collapsed-change";

// Collapse preference lives in localStorage; useSyncExternalStore reads it without a hydration mismatch.
function subscribeCollapsed(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(COLLAPSE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(COLLAPSE_EVENT, onChange);
  };
}

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeCollapsed(value: boolean) {
  try {
    localStorage.setItem(COLLAPSE_KEY, value ? "1" : "0");
  } catch {
    /* storage unavailable */
  }
  window.dispatchEvent(new Event(COLLAPSE_EVENT));
}

interface Props {
  sections: SectionDTO[];
  totalCount: number;
}

export default function SidebarClient({ sections, totalCount }: Props) {
  const pathname = usePathname();
  const collapsed = useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false);
  // The drawer is "open for this path": navigating anywhere closes it automatically.
  const [openOnPath, setOpenOnPath] = useState<string | null>(null);
  const mobileOpen = openOnPath === pathname;
  const setMobileOpen = (open: boolean) => setOpenOnPath(open ? pathname : null);

  // Sync the main column offset (CSS variable) with the collapse state.
  useEffect(() => {
    document.documentElement.style.setProperty(
      "--sidebar-width",
      collapsed ? "var(--sidebar-collapsed-width)" : "256px",
    );
  }, [collapsed]);

  // On mobile the drawer is always full width (never collapsed).
  const compact = collapsed && !mobileOpen;

  return (
    <>
      {/* Mobile top bar */}
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-white/[0.06] bg-surface px-4 md:hidden">
        <Brand compact={false} />
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open menu"
          aria-expanded={mobileOpen}
          className="flex size-9 items-center justify-center rounded-lg text-zinc-300 hover:bg-white/[0.06]"
        >
          <Menu className="size-5" />
        </button>
      </div>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-black/60 md:hidden" onClick={() => setMobileOpen(false)} aria-hidden />
      )}

      <aside
        aria-label="Main navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-surface py-5 transition-[transform,width] duration-300 ease-in-out md:w-[var(--sidebar-width)] md:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {/* Desktop collapse toggle */}
        <button
          type="button"
          onClick={() => writeCollapsed(!collapsed)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="absolute -right-3 top-10 z-[60] hidden size-6 items-center justify-center rounded-full border border-white/10 bg-surface-raised text-zinc-500 transition-colors hover:text-zinc-200 md:flex"
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>

        {/* Mobile close */}
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
          className="absolute right-3 top-4 flex size-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.06] md:hidden"
        >
          <X className="size-4" />
        </button>

        <div className={cn("mb-6", compact ? "flex justify-center px-2" : "px-5")}>
          <Brand compact={compact} />
        </div>

        <div className="custom-scrollbar flex-1 overflow-y-auto px-2">
          <NavGroup title="Browse" compact={compact}>
            <NavItem href="/" label="Explore" icon={Compass} active={pathname === "/"} compact={compact} count={totalCount} />
            <NavItem href="/prompts" label="Prompt Base" icon={Terminal} active={pathname.startsWith("/prompts") || pathname.startsWith("/md/")} compact={compact} />
          </NavGroup>

          {sections.map((section) => (
            <NavGroup key={section.id} title={section.title} compact={compact}>
              {section.categories.map((cat) => {
                const href = `/${cat.slug}`;
                const active = pathname === href;
                const Icon = resolveCategoryIcon(cat.iconName);
                return (
                  <NavItem
                    key={cat.id}
                    href={href}
                    label={cat.name}
                    active={active}
                    compact={compact}
                    count={cat.count}
                    activeIconClass={accentFor(cat.slug)}
                    icon={Icon}
                    iconNode={
                      isCloudinaryUrl(cat.iconUrl) ? (
                        <span className="relative block size-3.5">
                          <Image src={cat.iconUrl} alt="" fill sizes="14px" className="object-contain" />
                        </span>
                      ) : undefined
                    }
                  />
                );
              })}
            </NavGroup>
          ))}
        </div>

        <div className={cn("mt-2 space-y-1 border-t border-white/5 px-2 pt-4", compact && "flex flex-col items-center")}>
          <NavItem href="/submit" label="Submit a resource" icon={Send} active={pathname === "/submit"} compact={compact} />
          <NavItem
            href="/admin"
            label="Admin"
            icon={ShieldAlert}
            active={pathname.startsWith("/admin")}
            compact={compact}
            activeIconClass="bg-red-500/15 border-red-500/25 text-red-400"
          />
        </div>
      </aside>
    </>
  );
}

function Brand({ compact }: { compact: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="SynapDirectory home">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-white/10">
        <Zap className="size-4 text-white" aria-hidden />
      </span>
      {!compact && (
        <span className="text-[15px] font-semibold tracking-tight text-white">
          Synap<span className="text-zinc-500">Directory</span>
        </span>
      )}
    </Link>
  );
}

function NavGroup({ title, compact, children }: { title: string; compact: boolean; children: ReactNode }) {
  return (
    <div className="mb-5">
      {!compact && (
        <h2 className="mb-2 px-3 text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-500">{title}</h2>
      )}
      <nav className={cn("space-y-1", compact && "flex flex-col items-center")}>{children}</nav>
    </div>
  );
}

function NavItem({
  href,
  label,
  icon: Icon,
  iconNode,
  active,
  compact,
  count,
  activeIconClass = "bg-white/15 text-white border-white/20",
}: {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  iconNode?: ReactNode;
  active: boolean;
  compact: boolean;
  count?: number;
  activeIconClass?: string;
}) {
  const tooltip = compact ? `${label}${typeof count === "number" ? ` (${count})` : ""}` : undefined;
  return (
    <Link
      href={href}
      title={tooltip}
      aria-label={compact ? label : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex items-center rounded-lg border transition-colors duration-200",
        compact ? "justify-center px-1.5 py-1" : "w-full gap-2 px-2 py-1",
        active
          ? "border-white/5 bg-surface-active text-white shadow-sm"
          : "border-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200",
      )}
    >
      <span
        className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-md border transition-colors",
          active ? activeIconClass : "border-white/5 bg-zinc-800/50 text-zinc-400 group-hover:bg-zinc-800/80 group-hover:text-zinc-200",
        )}
      >
        {iconNode ?? <Icon className="size-[13px]" />}
      </span>
      {!compact && (
        <>
          <span className={cn("flex-1 truncate text-[13px]", active ? "font-medium text-white" : "text-zinc-300 group-hover:text-white")}>
            {label}
          </span>
          {typeof count === "number" && (
            <span className={cn("ml-auto shrink-0 text-[12px] tabular-nums", active ? "text-zinc-300" : "text-zinc-500")}>
              {count.toLocaleString()}
            </span>
          )}
        </>
      )}
    </Link>
  );
}
