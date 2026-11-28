"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Plus } from "lucide-react";
import type { SidebarCategoryNode } from "@/lib/queries/sidebar";
import { DynamicIcon } from "./DynamicIcon";

const STORAGE_KEY = "devbin:sidebar-open";
const EMPTY_MAP: Record<string, boolean> = {};
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedParsed: Record<string, boolean> = EMPTY_MAP;

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function getSnapshot(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedParsed;
    cachedRaw = raw;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        cachedParsed = parsed as Record<string, boolean>;
        return cachedParsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  cachedParsed = EMPTY_MAP;
  return cachedParsed;
}

function getServerSnapshot(): Record<string, boolean> {
  return EMPTY_MAP;
}

function writeStoredOpenMap(next: Record<string, boolean>) {
  try {
    const raw = JSON.stringify(next);
    cachedRaw = raw;
    cachedParsed = next;
    window.localStorage.setItem(STORAGE_KEY, raw);
  } catch {
    // ignore storage errors
  }
  for (const cb of listeners) cb();
}

function collectAncestorPaths(
  nodes: SidebarCategoryNode[],
  activePath: string,
  acc: Set<string>
): boolean {
  for (const node of nodes) {
    if (node.path === activePath) {
      return true;
    }
    if (
      node.children.length > 0 &&
      collectAncestorPaths(node.children, activePath, acc)
    ) {
      acc.add(node.path);
      return true;
    }
  }
  return false;
}

type SidebarTreeProps = {
  categories: SidebarCategoryNode[];
  isAdmin: boolean;
  onNavigate?: () => void;
};

export function SidebarTree({
  categories,
  isAdmin,
  onNavigate,
}: SidebarTreeProps) {
  const pathname = usePathname();
  const activeCategoryPath = useMemo(() => {
    if (!pathname.startsWith("/c/")) return "";
    return pathname.slice(3).replace(/\/+$/, "");
  }, [pathname]);

  const ancestorPaths = useMemo(() => {
    const acc = new Set<string>();
    if (activeCategoryPath) {
      collectAncestorPaths(categories, activeCategoryPath, acc);
    }
    return acc;
  }, [activeCategoryPath, categories]);

  const storedOpenMap = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  const toggleNode = (path: string, currentlyOpen: boolean) => {
    writeStoredOpenMap({ ...storedOpenMap, [path]: !currentlyOpen });
  };

  function renderNodes(nodes: SidebarCategoryNode[], depth: number) {
    const indent = depth === 0 ? 0 : 28 + (depth - 1) * 20;

    return nodes.map((node) => {
      const hasChildren = node.children.length > 0;
      const isOpen =
        node.path in storedOpenMap
          ? Boolean(storedOpenMap[node.path])
          : ancestorPaths.has(node.path);
      const isActive = activeCategoryPath === node.path;

      const guides: number[] = [];
      for (let l = 1; l <= depth; l++) {
        const guideX = 18 + (l - 1) * 20;
        guides.push(guideX - indent);
      }

      return (
        <div key={node.id} className="flex flex-col gap-[2px]">
          <div
            style={{
              marginLeft: `${indent}px`,
              width: `calc(100% - ${indent}px)`,
            }}
            className={`group relative flex items-center gap-2 h-8 px-2.5 rounded-[8px] text-[14px] transition-colors ${
              isActive
                ? "bg-[var(--bg-hover)] text-white font-medium shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04)]"
                : depth === 0
                  ? "text-[var(--text-nav)] font-medium hover:bg-[var(--bg-hover)]/60"
                  : "text-[var(--text-2)] font-normal hover:bg-[var(--bg-hover)]/60 hover:text-[var(--text-nav)]"
            }`}
          >
            {guides.map((leftPx, idx) => (
              <span
                key={idx}
                aria-hidden="true"
                style={{ left: `${leftPx}px` }}
                className="pointer-events-none absolute -top-px -bottom-px w-px bg-white/[0.09]"
              />
            ))}

            {depth === 0 && (
              <DynamicIcon
                name={node.icon}
                size={17}
                strokeWidth={1.8}
                style={{ color: node.color ?? "var(--text-3)" }}
                className="shrink-0"
              />
            )}

            <Link
              href={`/c/${node.path}`}
              onClick={onNavigate}
              aria-current={isActive ? "page" : undefined}
              className="flex-1 min-w-0 truncate py-1 no-underline text-inherit"
            >
              {node.name}
            </Link>

            {hasChildren && (
              <button
                type="button"
                aria-label={
                  isOpen ? `Collapse ${node.name}` : `Expand ${node.name}`
                }
                aria-expanded={isOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleNode(node.path, isOpen);
                }}
                className="flex items-center justify-center w-5 h-5 rounded-[5px] text-[var(--text-4)] hover:text-[var(--text-2)] hover:bg-white/[0.06] transition-colors shrink-0"
              >
                <ChevronRight
                  size={13}
                  strokeWidth={2}
                  className={`transition-transform duration-150 ${
                    isOpen ? "rotate-90" : ""
                  }`}
                />
              </button>
            )}

            <span className="text-[12.5px] text-[var(--text-3)] shrink-0">
              {node.count}
            </span>
          </div>

          {hasChildren && isOpen && renderNodes(node.children, depth + 1)}
        </div>
      );
    });
  }

  return (
    <div className="flex flex-col gap-[2px]">
      <div className="flex items-center justify-between h-6 pl-2.5 pr-1 pb-1">
        <span className="text-[12.5px] font-medium text-[var(--text-4)]">
          Categories
        </span>
        {isAdmin && (
          <Link
            href="/taxonomy"
            onClick={onNavigate}
            aria-label="Manage taxonomy"
            className="w-[22px] h-[22px] flex items-center justify-center rounded-[6px] text-[var(--text-4)] hover:text-[var(--text-2)] hover:bg-[var(--bg-hover)] transition-colors"
          >
            <Plus size={13} strokeWidth={2} />
          </Link>
        )}
      </div>

      {renderNodes(categories, 0)}
    </div>
  );
}
