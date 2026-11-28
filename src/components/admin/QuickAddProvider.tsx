"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { toast } from "sonner";
import {
  getBookmarkForEditAction,
  type EditableBookmark,
} from "@/lib/actions/bookmarks";
import type { QuickAddData } from "@/lib/queries/quick-add";
import { QuickAddDialog } from "./QuickAddDialog";

type OpenAddOptions = {
  defaultKindId?: string;
  defaultHasContent?: boolean;
  defaultCategoryId?: string | null;
};

type QuickAddContextValue = {
  openAdd: (options?: OpenAddOptions) => void;
  openEdit: (bookmark: EditableBookmark) => void;
  openEditById: (id: string) => Promise<void>;
};

const QuickAddContext = createContext<QuickAddContextValue | null>(null);

export function useQuickAdd() {
  return useContext(QuickAddContext);
}

type QuickAddProviderProps = {
  isAdmin: boolean;
  data: QuickAddData | null;
  children: React.ReactNode;
};

export function QuickAddProvider({
  isAdmin,
  data,
  children,
}: QuickAddProviderProps) {
  const [open, setOpen] = useState(false);
  const [dialogKey, setDialogKey] = useState(0);
  const [editItem, setEditItem] = useState<EditableBookmark | null>(null);
  const [defaultKindId, setDefaultKindId] = useState<string | undefined>(
    undefined
  );
  const [defaultCategoryId, setDefaultCategoryId] = useState<
    string | null | undefined
  >(undefined);

  const openAdd = useCallback(
    (options?: OpenAddOptions) => {
      if (!isAdmin || !data) return;
      let kindId = options?.defaultKindId;
      if (!kindId && options?.defaultHasContent) {
        kindId = data.kinds.find((k) => k.hasContent)?.id;
      }
      setEditItem(null);
      setDefaultKindId(kindId);
      setDefaultCategoryId(options?.defaultCategoryId ?? null);
      setDialogKey((k) => k + 1);
      setOpen(true);
    },
    [isAdmin, data]
  );

  const openEdit = useCallback(
    (bookmark: EditableBookmark) => {
      if (!isAdmin || !data) return;
      setEditItem(bookmark);
      setDefaultKindId(undefined);
      setDefaultCategoryId(undefined);
      setDialogKey((k) => k + 1);
      setOpen(true);
    },
    [isAdmin, data]
  );

  const openEditById = useCallback(
    async (id: string) => {
      if (!isAdmin || !data) return;
      try {
        const bookmark = await getBookmarkForEditAction(id);
        if (!bookmark) {
          toast.error("Bookmark not found");
          return;
        }
        openEdit(bookmark);
      } catch {
        toast.error("Failed to load bookmark");
      }
    },
    [isAdmin, data, openEdit]
  );

  // Global "N" shortcut for admins when not typing and no dialog is open
  useEffect(() => {
    if (!isAdmin || !data) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "n" && e.key !== "N") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (open) return;

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || target?.isContentEditable) {
        return;
      }
      if (document.querySelector('[role="dialog"]')) {
        return;
      }
      e.preventDefault();
      openAdd();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isAdmin, data, open, openAdd]);

  return (
    <QuickAddContext.Provider value={{ openAdd, openEdit, openEditById }}>
      {children}
      {isAdmin && data && (
        <QuickAddDialog
          key={dialogKey}
          open={open}
          data={data}
          initialEdit={editItem}
          defaultKindId={defaultKindId}
          defaultCategoryId={defaultCategoryId}
          onClose={() => setOpen(false)}
        />
      )}
    </QuickAddContext.Provider>
  );
}
