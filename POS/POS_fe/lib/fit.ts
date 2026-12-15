// Shrinking a printed document to fit a narrow screen (FitToWidth).
// Pure, so the check scripts can test it.

/** The payslip's layout width on screen, in CSS pixels: the laptop pop-up's
 *  room (860px wide, 16px padding each side), so every screen lays it out
 *  as the laptop does and only shrinks it */
export const PAPER_WIDTH = 828;

/** With at least this much room (a laptop, even with the pop-up's scroll
 *  bar) the document isn't shrunk: it just fills the room, as before */
export const FIT_FROM = 800;

/** How much to shrink: the room there is ÷ the paper's width, never more than 1 (no enlarging), never 0 or less */
export function fitScale(available: number, paper: number = PAPER_WIDTH): number {
  if (!Number.isFinite(available) || available <= 0 || paper <= 0 || available >= FIT_FROM) return 1;
  return Math.min(1, Math.round((available / paper) * 1000) / 1000);
}
