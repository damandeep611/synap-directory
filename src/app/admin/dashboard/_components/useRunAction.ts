"use client";

import { useTransition } from "react";
import toast from "react-hot-toast";
import type { ActionResult } from "@/lib/types";

/**
 * Runs a server action inside a transition and reports the REAL result:
 * success toast only when the action says success, error toast otherwise.
 * (Server actions call revalidatePath, so the page data refreshes on its own.)
 */
export function useRunAction() {
  const [pending, startTransition] = useTransition();

  function run<T>(action: () => Promise<ActionResult<T>>, successMessage?: string, onSuccess?: (data: T) => void) {
    startTransition(async () => {
      try {
        const res = await action();
        if (res.success) {
          if (successMessage) toast.success(successMessage);
          onSuccess?.(res.data);
        } else {
          toast.error(res.error);
        }
      } catch (error) {
        console.error(error);
        toast.error("Something went wrong");
      }
    });
  }

  return { pending, run };
}
