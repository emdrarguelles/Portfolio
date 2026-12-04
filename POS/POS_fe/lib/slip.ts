// Slip text (shared, no file access): how receipts and claim slips write
// times, order lines and amounts, like the shop's printed slips
// (developer's example, 2026-12-04):
//   9:34am, Fri 10 Jul 2026
//   Wash @120x2                240.00
//   - Per Load, Ana
//                SUBTOTAL      240.00
// Amounts have no peso sign. Times are Manila time.
import type { SaleLine } from "./cart";
import { SHOP_TIME_ZONE } from "./date";

const moneyFormatter = new Intl.NumberFormat("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 1240 → "1,240.00"; -24 → "-24.00" */
export const slipMoney = (amount: number) => moneyFormatter.format(amount);

/** A unit price: 120 → "120", 18.5 → "18.50" */
export const slipPrice = (price: number) => (Number.isInteger(price) ? String(price) : price.toFixed(2));

/** A quantity: 2 → "2", 1.5 (kilos) → "1.5" */
export const slipQty = (qty: number) => String(Number(qty.toFixed(2)));

/** "Wash @120x2" */
export const slipLineHead = (line: Pick<SaleLine, "name" | "unitPrice" | "qty">) =>
  `${line.name} @${slipPrice(line.unitPrice)}x${slipQty(line.qty)}`;

/** "- Per Load, Ana", or "- Pick-up" when nobody is named */
export const slipLineDetail = (line: Pick<SaleLine, "optionLabel" | "staff">) =>
  `- ${line.optionLabel}${line.staff ? `, ${line.staff}` : ""}`;

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: SHOP_TIME_ZONE,
});

/** An ISO time → "9:34am, Fri 10 Jul 2026" (Manila time) */
export function slipDateTime(iso: string): string {
  const p = Object.fromEntries(partsFormatter.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.hour}:${p.minute}${String(p.dayPeriod).toLowerCase()}, ${p.weekday} ${p.day} ${p.month} ${p.year}`;
}
