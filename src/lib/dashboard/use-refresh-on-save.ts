"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { FormState } from "./form-state";

/**
 * After a successful save, re-fetch the page so the signed-in data (streamed behind
 * <Suspense>) shows the change. Done from the client because the router keeps the
 * partially prerendered page's dynamic part when a Server Action calls refresh().
 */
export function useRefreshOnSave(state: FormState<string>): void {
  const router = useRouter();
  useEffect(() => {
    if (state.status === "saved") router.refresh();
  }, [state, router]);
}
