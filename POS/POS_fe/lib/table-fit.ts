// DataTable fit rule (shared, no file access): how the columns share the
// box until someone drags a width. Each column has a smallest width: the
// larger of `floor` × its set width and what its heading's longest word
// needs (developer, 2026-12-04: headings wrap between words, never inside
// one: "Days / worked", not "Days / worke / d"). Columns share the box in
// proportion to their set widths; a column that would go under its smallest
// width stays at it and the others share what's left. Only when the
// smallest widths together are wider than the box does it scroll sideways.

/** The words of a heading: split on spaces and slashes ("Suggested OT (hours)" → 3) */
export const headingWords = (label: string) => label.split(/[\s/]+/).filter((w) => w !== "");

/** Each column's smallest width: max(floor × width, need) */
export const smallestWidths = (widths: readonly number[], needs: readonly number[], floor: number) =>
  widths.map((w, i) => Math.max(w * floor, needs[i] ?? 0));

/**
 * Column widths in px for a box `box` px wide. `widths` = each column's set
 * width; `needs` = px for its heading's longest word plus padding and sort
 * arrow (0 = none). Sums to `box` when the smallest widths fit, else to
 * their total (the box then scrolls sideways).
 */
export function fitColumns(widths: readonly number[], needs: readonly number[], floor: number, box: number): number[] {
  const mins = smallestWidths(widths, needs, floor);
  const minTotal = mins.reduce((t, m) => t + m, 0);
  if (minTotal >= box) return mins;
  const fixed = widths.map(() => false);
  // Share the box; any column under its smallest width is fixed there, then share again
  for (;;) {
    const room = box - mins.reduce((t, m, i) => t + (fixed[i] ? m : 0), 0);
    const freeTotal = widths.reduce((t, w, i) => t + (fixed[i] ? 0 : w), 0);
    if (freeTotal <= 0) return mins;
    const scale = room / freeTotal;
    let changed = false;
    widths.forEach((w, i) => {
      if (!fixed[i] && w * scale < mins[i]) {
        fixed[i] = true;
        changed = true;
      }
    });
    if (!changed) return widths.map((w, i) => (fixed[i] ? mins[i] : w * scale));
  }
}
