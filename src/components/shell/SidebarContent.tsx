"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ChevronsUpDown,
  Clock,
  Home,
  Library,
  ListFilter,
  LogOut,
  Network,
  Plus,
  Search,
  Terminal,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useQuickAdd } from "@/components/admin/QuickAddProvider";
import { authClient } from "@/utils/auth-client";
import type { SidebarData } from "@/lib/queries/sidebar";
import type { Viewer } from "@/lib/viewer";
import { SidebarTree } from "./SidebarTree";

type SidebarContentProps = {
  data: SidebarData;
  viewer: Viewer;
  onNavigate?: () => void;
  onOpenSearch?: () => void;
};

const PIN_TONES = [
  { bg: "var(--text-1)", fg: "var(--bg-app)" },
  {
    bg: "color-mix(in srgb, var(--cat-green) 16%, var(--bg-panel))",
    fg: "var(--cat-green)",
  },
  {
    bg: "color-mix(in srgb, var(--cat-blue) 16%, var(--bg-panel))",
    fg: "var(--cat-blue)",
  },
  {
    bg: "color-mix(in srgb, var(--cat-rose) 16%, var(--bg-panel))",
    fg: "var(--cat-rose)",
  },
  {
    bg: "color-mix(in srgb, var(--cat-amber) 16%, var(--bg-panel))",
    fg: "var(--cat-amber)",
  },
];

function SidebarNavLinks({
  data,
  onNavigate,
}: {
  data: SidebarData;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isRecent =
    pathname === "/library" && searchParams.get("added") === "7d";

  const navItems = [
    {
      key: "home",
      label: "Home",
      href: "/",
      icon: Home,
      iconColor: "var(--cat-orange)",
      active: pathname === "/",
    },
    {
      key: "library",
      label: "Library",
      href: "/library",
      icon: Library,
      iconColor: "var(--cat-blue)",
      count: data.libraryCount,
      active: pathname === "/library" && !isRecent,
    },
    {
      key: "prompts",
      label: "Prompts",
      href: "/prompts",
      icon: Terminal,
      iconColor: "var(--cat-prompt)",
      count: data.promptCount,
      active: pathname === "/prompts",
    },
    {
      key: "recent",
      label: "Recently added",
      href: "/library?sort=newest&added=7d",
      icon: Clock,
      iconColor: "var(--cat-sky)",
      badge: data.recentCount > 0 ? `${data.recentCount} new` : undefined,
      active: isRecent,
    },
  ];

  return (
    <div className="flex flex-col gap-[2px]">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.key}
            href={item.href}
            onClick={onNavigate}
            aria-current={item.active ? "page" : undefined}
            className={`flex items-center gap-[11px] h-[34px] px-2.5 rounded-[8px] text-[14px] font-medium no-underline transition-colors ${
              item.active
                ? "bg-[var(--bg-hover)] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04)]"
                : "text-[var(--text-nav)] hover:bg-[var(--bg-hover)]/60"
            }`}
          >
            <Icon
              size={17}
              strokeWidth={1.8}
              style={{ color: item.iconColor }}
              className="shrink-0"
            />
            <span className="flex-1 truncate">{item.label}</span>
            {item.badge && (
              <span className="flex items-center gap-[5px] text-[12px] text-[var(--warn)]">
                <span className="w-[5px] h-[5px] rounded-full bg-[var(--warn)]" />
                {item.badge}
              </span>
            )}
            {typeof item.count === "number" && (
              <span className="text-[12.5px] font-normal text-[var(--text-3)]">
                {item.count}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );
}

export function SidebarContent({
  data,
  viewer,
  onNavigate,
  onOpenSearch,
}: SidebarContentProps) {
  const pathname = usePathname();
  const router = useRouter();
  const quickAdd = useQuickAdd();

  const handleSignOut = async () => {
    await authClient.signOut();
    onNavigate?.();
    router.refresh();
  };

  const initial = (viewer.name?.trim()[0] ?? "A").toUpperCase();

  return (
    <nav
      aria-label="Main"
      className="w-full min-h-full box-border bg-[var(--bg-app)] text-[var(--text-nav)] flex flex-col gap-[18px] pt-4 pr-2.5 pb-3 pl-3"
    >
      {/* Logo */}
      <Link
        href="/"
        onClick={onNavigate}
        className="flex items-center gap-2.5 px-1 no-underline"
      >
        <div className="w-[26px] h-[26px] rounded-[7px] bg-[var(--text-1)] flex items-center justify-center shrink-0">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--bg-app)"
            strokeWidth="2.4"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="6" cy="7" r="2.2" />
            <circle cx="18" cy="7" r="2.2" />
            <circle cx="12" cy="18" r="2.2" />
            <path d="M7.8 8.8l3 7M16.2 8.8l-3 7" />
          </svg>
        </div>
        <span className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-1)]">
          devbin
        </span>
      </Link>

      {/* Search trigger */}
      <button
        type="button"
        onClick={() => {
          onNavigate?.();
          onOpenSearch?.();
        }}
        className="flex items-center gap-2 w-full h-9 pl-2.5 pr-1.5 bg-[var(--bg-sunken)] border border-white/[0.08] rounded-[9px] text-[var(--text-3)] text-[13.5px] cursor-pointer hover:border-white/[0.14] transition-colors"
      >
        <Search size={15} strokeWidth={1.8} className="shrink-0" />
        <span className="flex-1 text-left truncate">Search everything…</span>
        <kbd className="font-mono text-[11px] text-[var(--text-2)] px-1.5 py-px rounded-[5px] bg-[var(--bg-hover)] border border-white/[0.08]">
          ⌘K
        </kbd>
      </button>

      {/* Primary nav */}
      <Suspense fallback={<div className="h-[142px]" />}>
        <SidebarNavLinks data={data} onNavigate={onNavigate} />
      </Suspense>

      {/* Categories tree */}
      <SidebarTree
        categories={data.categories}
        isAdmin={viewer.isAdmin}
        onNavigate={onNavigate}
      />

      {/* Pinned */}
      {data.pinned.length > 0 && (
        <div className="flex flex-col gap-[2px]">
          <div className="flex items-center justify-between h-6 pl-2.5 pr-1 pb-1">
            <span className="text-[12.5px] font-medium text-[var(--text-4)]">
              Pinned
            </span>
          </div>
          {data.pinned.map((pin, index) => {
            const tone = PIN_TONES[index % PIN_TONES.length];
            const mono = (pin.title.trim()[0] ?? "?").toUpperCase();
            return (
              <a
                key={pin.id}
                href={pin.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onNavigate}
                className="flex items-center gap-2.5 h-8 px-2.5 rounded-[8px] text-[var(--text-soft)] no-underline text-[14px] hover:bg-[var(--bg-hover)]/60 transition-colors"
              >
                <span
                  style={{ backgroundColor: tone.bg, color: tone.fg }}
                  className="w-[18px] h-[18px] shrink-0 rounded-[5px] flex items-center justify-center text-[10.5px] font-bold"
                >
                  {mono}
                </span>
                <span className="flex-1 truncate">{pin.title}</span>
              </a>
            );
          })}
        </div>
      )}

      {/* Admin section */}
      {viewer.isAdmin && (
        <div className="flex flex-col gap-[2px]">
          <div className="flex items-center h-6 pl-2.5 pr-1 pb-1">
            <span className="text-[12.5px] font-medium text-[var(--text-4)]">
              Admin
            </span>
          </div>
          <Link
            href="/manage"
            onClick={onNavigate}
            aria-current={pathname === "/manage" ? "page" : undefined}
            className={`flex items-center gap-[11px] h-[34px] px-2.5 rounded-[8px] text-[14px] font-medium no-underline transition-colors ${
              pathname === "/manage"
                ? "bg-[var(--bg-hover)] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04)]"
                : "text-[var(--text-nav)] hover:bg-[var(--bg-hover)]/60"
            }`}
          >
            <ListFilter
              size={17}
              strokeWidth={1.8}
              className="shrink-0 text-[var(--text-3)]"
            />
            <span className="flex-1 truncate">Manage bookmarks</span>
            {data.needsAttentionCount > 0 && (
              <span className="flex items-center gap-[5px] text-[12px] font-normal text-[var(--warn)] shrink-0">
                <span className="w-[5px] h-[5px] rounded-full bg-[var(--warn)]" />
                {data.needsAttentionCount} to fix
              </span>
            )}
          </Link>
          <Link
            href="/taxonomy"
            onClick={onNavigate}
            aria-current={pathname === "/taxonomy" ? "page" : undefined}
            className={`flex items-center gap-[11px] h-[34px] px-2.5 rounded-[8px] text-[14px] font-medium no-underline transition-colors ${
              pathname === "/taxonomy"
                ? "bg-[var(--bg-hover)] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04)]"
                : "text-[var(--text-nav)] hover:bg-[var(--bg-hover)]/60"
            }`}
          >
            <Network
              size={17}
              strokeWidth={1.8}
              className="shrink-0 text-[var(--text-3)]"
            />
            <span className="flex-1 truncate">Taxonomy</span>
          </Link>
        </div>
      )}

      <div className="flex-1" />

      {/* Bottom: Visitor */}
      {viewer.role === "visitor" && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-2 p-3 rounded-[12px] bg-[var(--bg-sunken)] border border-[var(--border)]">
            <span className="text-[13px] font-medium text-[var(--text-1)]">
              Search with AI
            </span>
            <span className="text-[12.5px] leading-[1.45] text-[var(--text-3)]">
              Get an explanation of which tools fit your project.
            </span>
            <Link
              href="/login"
              onClick={onNavigate}
              className="flex items-center justify-center h-[30px] rounded-[8px] bg-[var(--text-1)] text-[var(--bg-app)] text-[13px] font-medium no-underline hover:opacity-90 transition-opacity"
            >
              Sign in
            </Link>
          </div>
          <Link
            href="/suggest"
            onClick={onNavigate}
            className="px-2 py-1 text-[12.5px] text-[var(--text-4)] hover:text-[var(--text-2)] no-underline transition-colors"
          >
            Suggest a link
          </Link>
        </div>
      )}

      {/* Bottom: Admin */}
      {viewer.isAdmin && (
        <div className="flex flex-col gap-[2px] pt-2.5 border-t border-white/[0.06]">
          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              quickAdd?.openAdd();
            }}
            className="flex items-center gap-2.5 h-[34px] pl-2.5 pr-2 rounded-[8px] text-[var(--text-soft)] text-[14px] hover:bg-[var(--bg-hover)]/60 transition-colors cursor-pointer"
          >
            <Plus size={16} strokeWidth={1.9} className="shrink-0" />
            <span className="flex-1 text-left">Add bookmark</span>
            <kbd className="font-mono text-[11px] text-[var(--text-2)] px-1.5 py-px rounded-[5px] bg-[var(--bg-hover)] border border-white/[0.08]">
              N
            </kbd>
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger
              type="button"
              className="flex items-center gap-2.5 w-full p-2 mt-1 rounded-[10px] hover:bg-[var(--bg-hover)]/60 transition-colors cursor-pointer text-left"
            >
              <span className="w-7 h-7 shrink-0 rounded-full bg-[var(--bg-avatar)] text-[var(--text-1)] flex items-center justify-center text-[12px] font-semibold">
                {initial}
              </span>
              <span className="flex-1 flex flex-col min-w-0">
                <span className="text-[13.5px] font-medium text-[var(--text-1)] truncate">
                  {viewer.name ?? "Admin"}
                </span>
                <span className="text-[12px] text-[var(--text-3)]">Owner</span>
              </span>
              <ChevronsUpDown
                size={14}
                strokeWidth={2}
                className="text-[var(--text-4)] shrink-0"
              />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top" className="w-48">
              <DropdownMenuItem
                onClick={handleSignOut}
                className="cursor-pointer text-[var(--danger)] focus:text-[var(--danger)]"
              >
                <LogOut size={14} className="mr-2" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      {/* Bottom: Signed-in non-admin */}
      {viewer.role !== "visitor" && !viewer.isAdmin && (
        <div className="flex flex-col gap-2 pt-2.5 border-t border-white/[0.06]">
          <Link
            href="/suggest"
            onClick={onNavigate}
            className="px-2 py-1 text-[12.5px] text-[var(--text-4)] hover:text-[var(--text-2)] no-underline transition-colors"
          >
            Suggest a link
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger
              type="button"
              className="flex items-center gap-2.5 w-full p-2 rounded-[10px] hover:bg-[var(--bg-hover)]/60 transition-colors cursor-pointer text-left"
            >
              <span className="w-7 h-7 shrink-0 rounded-full bg-[var(--bg-avatar)] text-[var(--text-1)] flex items-center justify-center text-[12px] font-semibold">
                {initial}
              </span>
              <span className="flex-1 flex flex-col min-w-0">
                <span className="text-[13.5px] font-medium text-[var(--text-1)] truncate">
                  {viewer.name ?? "Member"}
                </span>
                <span className="text-[12px] text-[var(--text-3)] capitalize">
                  {viewer.role}
                </span>
              </span>
              <ChevronsUpDown
                size={14}
                strokeWidth={2}
                className="text-[var(--text-4)] shrink-0"
              />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top" className="w-48">
              <DropdownMenuItem
                onClick={handleSignOut}
                className="cursor-pointer text-[var(--danger)] focus:text-[var(--danger)]"
              >
                <LogOut size={14} className="mr-2" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </nav>
  );
}
