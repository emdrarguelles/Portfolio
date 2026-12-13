// Shared data shapes. These describe data only (no icons, no colours), so
// in Phase 3 the same shapes can come back from lib/data/*.ts unchanged.

/** How a stat's value is shown: "peso" = ₱6,734.00, "count" = 115 */
export type StatFormat = "peso" | "count";

export type StatId =
  | "netSales"
  | "discounts"
  | "transactions"
  | "costOfGoods"
  | "items"
  | "profit"
  | "refunds"
  | "lowStock"
  | "onlineOrdersTotal"
  | "onlineOrdersCount";

export type Stat = {
  id: StatId;
  label: string;
  value: number;
  format: StatFormat;
  /** A short line under the label, only when the number needs explaining */
  note?: string;
  /** The card opens this page (Low Stock → Inventory) */
  href?: string;
};

/** A payment method's id (lib/payment-methods.ts): "Cash", "GCash", "Maya", "Card", "BankTransfer" or "m6", "m7", … */
export type PaymentMethod = string;

export type PaymentTotal = {
  method: PaymentMethod;
  /** The method's name now */
  name: string;
  amount: number;
};

/** How the Sales by Date chart groups sales */
export type SalesView = "hourly" | "daily" | "monthly";

/** One point on the Sales by Date chart, e.g. { label: "2pm", sales: 1250 } */
export type SalesPoint = {
  label: string;
  sales: number;
};

export type DateRange = {
  /** "YYYY-MM-DD", Manila calendar date */
  from: string;
  /** "YYYY-MM-DD", inclusive */
  to: string;
};
