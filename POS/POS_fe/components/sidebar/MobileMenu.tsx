"use client";
// The back office's slide-out menu on small screens (under 900px wide).
// Open / closed is written onto <html data-menu="open">, like the sidebar's
// collapse (SidebarToggle), so the Sidebar stays a Server Component and the
// CSS (sidebar.module.css, layout.module.css) does the showing and hiding.
// On 900px and wider none of this shows (the CSS hides it).
//   MenuButton   → ☰ in the top bar (no word; screen readers say "Open the menu"): opens it
//   MenuClose    → ✕ at the top of the menu
//   MenuBackdrop → the dimmed page behind it (tap = close); also closes the
//                  menu when a new page opens, a menu link is tapped, or Esc
// Rules for when it closes: lib/menu.ts.
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { menuClosesOn, type MenuEvent } from "@/lib/menu";
import styles from "./sidebar.module.css";

export const SIDEBAR_ID = "main-sidebar";

function setMenuOpen(open: boolean) {
  const html = document.documentElement;
  if (open) html.dataset.menu = "open";
  else delete html.dataset.menu;
}

const isMenuOpen = () => document.documentElement.dataset.menu === "open";

function closeOn(event: MenuEvent) {
  if (isMenuOpen() && menuClosesOn(event)) setMenuOpen(false);
}

/** Follows <html data-menu>, for aria-expanded */
function useMenuOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const html = document.documentElement;
    const watch = new MutationObserver(() => setOpen(isMenuOpen()));
    watch.observe(html, { attributes: true, attributeFilter: ["data-menu"] });
    return () => watch.disconnect();
  }, []);
  return open;
}

export function MenuButton() {
  const open = useMenuOpen();
  return (
    <button
      type="button"
      className={styles.menuButton}
      aria-controls={SIDEBAR_ID}
      aria-expanded={open}
      aria-label="Open the menu"
      onClick={() => {
        setMenuOpen(true);
        // Move the focus into the menu (its ✕), so the keyboard follows
        document.querySelector<HTMLButtonElement>(`#${SIDEBAR_ID} [data-menu-close]`)?.focus();
      }}
    >
      <Menu size={20} aria-hidden="true" />
    </button>
  );
}

export function MenuClose() {
  return (
    <button
      type="button"
      className={styles.menuClose}
      data-menu-close=""
      aria-label="Close the menu"
      onClick={() => closeOn({ kind: "close" })}
    >
      <X size={20} aria-hidden="true" />
    </button>
  );
}

export function MenuBackdrop() {
  const pathname = usePathname();
  const first = useRef(true);

  // A new page opened
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    closeOn({ kind: "navigate" });
  }, [pathname]);

  // Esc, and a tap on a link in the menu (also the page already open)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      closeOn({ kind: "key", key: e.key });
    }
    function onClick(e: MouseEvent) {
      if ((e.target as Element | null)?.closest?.(`#${SIDEBAR_ID} a`)) closeOn({ kind: "link" });
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
      setMenuOpen(false);
    };
  }, []);

  return <div className={styles.menuBackdrop} aria-hidden="true" onClick={() => closeOn({ kind: "backdrop" })} />;
}
