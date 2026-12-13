// Printing receipts and claim slips on 58mm till paper (plain rules, no
// React; components/receipts/SlipPaper.tsx uses them).
//
// 58mm paper prints 48mm wide (about 5mm left blank each side) and fits 32
// characters a line. Browsers can't make a page "as long as what's on
// it", so right before printing the slip's real height is measured and
// the page is made that long: no blank paper after it, nothing cut off.

export const PAPER_WIDTH_MM = 58;
export const PRINT_WIDTH_MM = 48;
/** A little extra at the bottom, so rounding never pushes the last line onto a second page */
export const PAGE_EXTRA_MM = 3;
/** Never shorter than this (a tiny slip still feeds out of the printer) */
export const PAGE_MIN_MM = 40;

const PX_PER_MM = 96 / 25.4;

/** The page length (whole mm) for a slip this many CSS pixels tall */
export function pageLengthMm(slipHeightPx: number): number {
  if (!Number.isFinite(slipHeightPx) || slipHeightPx <= 0) return PAGE_MIN_MM;
  return Math.max(PAGE_MIN_MM, Math.ceil(slipHeightPx / PX_PER_MM + PAGE_EXTRA_MM));
}

/** The @page rule for that length: 58mm wide, no margins (the slip has its own) */
export function pageRule(lengthMm: number): string {
  return `@page { size: ${PAPER_WIDTH_MM}mm ${lengthMm}mm; margin: 0; }`;
}
