"use client";
// useCloseMenu (client): closes an open header menu (the bell's list, the
// account menu) on a press outside it, or on Escape.
import { useEffect, type RefObject } from "react";

/** `close` must keep its identity between renders (a state setter wrapped in useCallback) */
export function useCloseMenu(open: boolean, menuRef: RefObject<HTMLElement | null>, close: () => void) {
  useEffect(() => {
    if (!open) return;

    function onPress(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) close();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }

    document.addEventListener("mousedown", onPress);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPress);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, menuRef, close]);
}
