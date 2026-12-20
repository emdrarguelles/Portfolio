"use client";
// useTouchKeyboard (client): keeps the tablet's keyboard out of the way on
// the Register. Touch screens only; a laptop works as before.
//   - Tapping anything that isn't a text box, scrolling, or Enter in a box
//     that isn't part of a form (search, cash received, notes) closes it.
//   - A browser that lays the keyboard over the page instead of shrinking
//     it: --keyboard-cover says by how much, and RegisterShell.module.css
//     takes that off the Register's height.
import { useEffect } from "react";
import { isTextBox, isTouchScreen, keyboardCover, SCROLL_MIN_PX } from "@/lib/touch-keyboard";

/** The text box being typed in, or null */
function typingIn(): HTMLInputElement | HTMLTextAreaElement | null {
  const el = document.activeElement;
  return el && isTextBox(el as HTMLInputElement) ? (el as HTMLInputElement) : null;
}

export function useTouchKeyboard() {
  useEffect(() => {
    let start = { x: 0, y: 0 };

    // On the click, not the touch before it: closing the keyboard moves the
    // page, and the tap must land on what was under the finger. Capture
    // phase, so a button that puts the cursor in a box still can.
    function onClick(e: MouseEvent) {
      if (!isTouchScreen()) return;
      const target = e.target as Element;
      if (isTextBox(target as HTMLInputElement) || target.closest("label")) return;
      typingIn()?.blur();
    }
    function onTouchStart(e: TouchEvent) {
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
    function onTouchMove(e: TouchEvent) {
      const box = typingIn();
      if (!box || e.target === box) return; // moving the cursor inside the box
      const { clientX, clientY } = e.touches[0];
      if (Math.hypot(clientX - start.x, clientY - start.y) >= SCROLL_MIN_PX) box.blur();
    }
    function onKeyDown(e: KeyboardEvent) {
      const box = typingIn();
      if (e.key === "Enter" && !e.isComposing && isTouchScreen() && box?.tagName === "INPUT" && !box.form) box.blur();
    }

    const visible = window.visualViewport;
    function onResize() {
      if (!visible) return;
      const cover = isTouchScreen() ? keyboardCover(window.innerHeight, visible.height, visible.scale) : 0;
      document.documentElement.style.setProperty("--keyboard-cover", `${cover}px`);
      // The box being typed in stays in sight after the page gets shorter
      if (isTouchScreen()) typingIn()?.scrollIntoView({ block: "nearest" });
    }

    document.addEventListener("click", onClick, true);
    document.addEventListener("touchstart", onTouchStart, { passive: true });
    document.addEventListener("touchmove", onTouchMove, { passive: true });
    document.addEventListener("keydown", onKeyDown);
    visible?.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("touchstart", onTouchStart);
      document.removeEventListener("touchmove", onTouchMove);
      document.removeEventListener("keydown", onKeyDown);
      visible?.removeEventListener("resize", onResize);
      document.documentElement.style.removeProperty("--keyboard-cover");
    };
  }, []);
}
