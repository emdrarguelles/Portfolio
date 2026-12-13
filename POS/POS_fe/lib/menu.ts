// The back office's slide-out menu on small screens (under 900px wide):
// ☰ Menu opens the sidebar over the page. Plain rules (no React), so the
// check scripts can test them; components/sidebar/MobileMenu.tsx uses them.

/** Below this width the sidebar is a slide-out menu (same number as the CSS) */
export const MENU_BREAKPOINT = 900;

export type MenuEvent =
  | { kind: "navigate" } // a new page opened
  | { kind: "link" } // a link in the menu was tapped
  | { kind: "backdrop" } // the dimmed page was tapped
  | { kind: "close" } // the ✕ button
  | { kind: "key"; key: string };

/** Whether an open menu closes on this event */
export function menuClosesOn(event: MenuEvent): boolean {
  if (event.kind === "key") return event.key === "Escape";
  return true;
}
