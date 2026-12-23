// The tablet's on-screen keyboard (plain rules, no React): what counts as a
// touch screen or a text box, and how much of the page the keyboard covers.
// isTouchScreen and openDialog are used on every page, so the keyboard opens
// only when a box is tapped (decision 0056); the rest by the Register
// (useTouchKeyboard.ts).

/** Mostly used by finger (a tablet or phone)? A laptop with a mouse is not. */
export const isTouchScreen = (): boolean =>
  typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

/**
 * Opens a <dialog>. The browser puts the cursor in its first box; on a touch
 * screen it is taken out again, so the keyboard opens only when a box is tapped.
 */
export function openDialog(dialog: HTMLDialogElement | null) {
  dialog?.showModal();
  if (isTouchScreen() && isTextBox(document.activeElement as HTMLInputElement | null)) {
    (document.activeElement as HTMLElement).blur();
  }
}

const NO_KEYBOARD = new Set([
  "button",
  "submit",
  "reset",
  "checkbox",
  "radio",
  "file",
  "range",
  "color",
  "image",
  "hidden",
]);

/** A box that opens the keyboard when it is tapped */
export function isTextBox(el: { tagName: string; type?: string } | null | undefined): boolean {
  if (!el) return false;
  return el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !NO_KEYBOARD.has((el.type ?? "text").toLowerCase()));
}

/** Less than this is the browser's own bars moving, not a keyboard */
export const KEYBOARD_MIN_PX = 120;

/**
 * How many pixels of the page the keyboard lies OVER. 0 when the browser
 * already shrank the page (interactive-widget in app/layout.tsx), and 0
 * while zoomed in, when the visible part is smaller for another reason.
 */
export function keyboardCover(pageHeight: number, visibleHeight: number, zoom: number): number {
  const covered = Math.round(pageHeight - visibleHeight);
  return Math.abs(zoom - 1) < 0.05 && covered >= KEYBOARD_MIN_PX ? covered : 0;
}

/** A finger moved this far is scrolling, not tapping */
export const SCROLL_MIN_PX = 12;
