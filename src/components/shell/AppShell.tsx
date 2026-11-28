"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, Search } from "lucide-react";
import { QuickAddProvider } from "@/components/admin/QuickAddProvider";
import { CommandPalette } from "@/components/search/CommandPalette";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import type { QuickAddData } from "@/lib/queries/quick-add";
import type { SidebarData } from "@/lib/queries/sidebar";
import type { Viewer } from "@/lib/viewer";
import { SidebarContent } from "./SidebarContent";

type AppShellProps = {
  viewer: Viewer;
  sidebarData: SidebarData;
  quickAddData: QuickAddData | null;
  children: React.ReactNode;
};

export function AppShell({
  viewer,
  sidebarData,
  quickAddData,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  return (
    <QuickAddProvider isAdmin={viewer.isAdmin} data={quickAddData}>
      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        viewer={viewer}
      />
      <div className="min-h-screen w-full bg-[var(--bg-app)] flex flex-col min-[900px]:flex-row">
      {/* Mobile top bar (< 900px) */}
      <header className="min-[900px]:hidden sticky top-0 z-30 h-12 px-3 flex items-center justify-between bg-[var(--bg-app)] border-b border-[var(--border)]">
        <Link href="/" className="flex items-center gap-2.5 no-underline">
          <div className="w-[24px] h-[24px] rounded-[6px] bg-[var(--text-1)] flex items-center justify-center shrink-0">
            <svg
              width="14"
              height="14"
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

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Search"
            onClick={() => setPaletteOpen(true)}
            className="w-9 h-9 flex items-center justify-center rounded-[8px] text-[var(--text-2)] hover:bg-[var(--bg-hover)] transition-colors"
          >
            <Search size={17} strokeWidth={1.8} />
          </button>
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setMobileOpen(true)}
            className="w-9 h-9 flex items-center justify-center rounded-[8px] text-[var(--text-2)] hover:bg-[var(--bg-hover)] transition-colors"
          >
            <Menu size={18} strokeWidth={1.8} />
          </button>
        </div>
      </header>

      {/* Mobile drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="w-[260px] p-0 bg-[var(--bg-app)] border-r border-[var(--border)] overflow-y-auto no-scrollbar"
        >
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarContent
            data={sidebarData}
            viewer={viewer}
            onNavigate={() => setMobileOpen(false)}
            onOpenSearch={() => setPaletteOpen(true)}
          />
        </SheetContent>
      </Sheet>

      {/* Desktop sidebar */}
      <aside className="hidden min-[900px]:block w-[240px] shrink-0 sticky top-0 h-screen overflow-y-auto no-scrollbar">
        <SidebarContent
          data={sidebarData}
          viewer={viewer}
          onOpenSearch={() => setPaletteOpen(true)}
        />
      </aside>

      {/* Main content panel */}
      <main className="flex-1 min-w-0 min-h-[calc(100vh-48px)] min-[900px]:min-h-[calc(100vh-16px)] min-[900px]:my-2 min-[900px]:mr-2 bg-[var(--bg-panel)] min-[900px]:border min-[900px]:border-[var(--border)] min-[900px]:rounded-[14px] shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] overflow-x-hidden">
        {children}
      </main>
      </div>
    </QuickAddProvider>
  );
}
