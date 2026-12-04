// Number formatting, in one place so every screen shows money the same way.
import type { StatFormat } from "./types";

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const countFormatter = new Intl.NumberFormat("en-PH");

/** 6734 → "₱6,734.00" */
export function formatPeso(amount: number): string {
  return pesoFormatter.format(amount);
}

const pesoShortFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  notation: "compact",
  maximumFractionDigits: 1,
});

/** 1250 → "₱1.3K", for chart axes where space is tight */
export function formatPesoShort(amount: number): string {
  return pesoShortFormatter.format(amount);
}

/** 12345 → "12,345" */
export function formatCount(count: number): string {
  return countFormatter.format(count);
}

/** 3 → "P-3", the claim number of a parked order */
export function formatClaimNo(claimNo: number): string {
  return `P-${claimNo}`;
}

export function formatStat(value: number, format: StatFormat): string {
  return format === "peso" ? formatPeso(value) : formatCount(value);
}
