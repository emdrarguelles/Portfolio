// The Register's pay area on smaller screens (narrower than 900px or
// shorter than 820px): folded to a slim bar (Total + Pay) so the chosen
// items get the room, opened with Pay ▲, folded with Pay ▼. On larger screens
// the CSS always shows it open, whatever this says. Plain function, so the
// check scripts can test it.

export type PayAreaSeen = {
  /** Lines in the order */
  lines: number;
  /** What the Register's right panel shows: "order", "saved", "customer", "slip" */
  view: string;
};

/**
 * Whether the pay area stays open after the order or the panel changed.
 * It folds again when the order empties (a sale, a park, Close) and when
 * the panel leaves the order (Saved Park, a receipt, the customer search).
 * An empty order can still be opened by hand (Print → reprint the last
 * receipt), so only going from some lines to none folds it.
 */
export function payAreaOpenAfter(open: boolean, before: PayAreaSeen, now: PayAreaSeen): boolean {
  if (!open) return false;
  if (now.view !== "order") return false;
  if (before.lines > 0 && now.lines === 0) return false;
  return true;
}
