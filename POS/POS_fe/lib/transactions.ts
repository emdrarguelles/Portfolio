// Transactions rules: reading the URL, searching, pages, period totals, CSV.
// Plain functions (no React, no files), used by the Transactions pages and
// the CSV export route, so the table and the download always agree.
import { roundMoney, saleMethodLabel, salePayments } from "./cart";
import { SEED_METHODS, type PayMethod } from "./payment-methods";
import type { Sale } from "./data/sales";
import { formatHour, formatMonth, formatShortDay, getShopHour, getShopToday } from "./date";
import { firstParam, parseDateRange, type RawSearchParams } from "./date-range";
import type { PaymentMethod, SalesView } from "./types";

/** Refund reason length, checked in the dialog and again on the server */
type RefundStep = { at: string; approvedBy?: { name: string }; reason: string };

/** One line of a sale's refund history */
export type RefundEvent = { kind: "refunded" | "reverted"; at: string; by: string | null; reason: string };

/** Every refund and revert of a sale, oldest first; nothing is ever dropped (decision 0059) */
export function refundHistory(sale: {
  refund?: RefundStep;
  revertedRefunds?: readonly { refund: RefundStep; at: string; by: { name: string }; reason: string }[];
}): RefundEvent[] {
  const refunded = (r: RefundStep): RefundEvent => ({
    kind: "refunded",
    at: r.at,
    by: r.approvedBy?.name ?? null,
    reason: r.reason,
  });
  const events = (sale.revertedRefunds ?? []).flatMap((x): RefundEvent[] => [
    refunded(x.refund),
    { kind: "reverted", at: x.at, by: x.by.name, reason: x.reason },
  ]);
  return sale.refund ? [...events, refunded(sale.refund)] : events;
}

export const REFUND_REASON_MIN = 3;
export const REFUND_REASON_MAX = 200;

// ---------- URL → filters ----------

export const PAGE_SIZES = [10, 25, 50] as const;

export type TransactionFilters = {
  from: string;
  to: string;
  /** Digits only; matches receipt numbers containing them */
  receipt: string;
  method: PaymentMethod | "";
  staff: string;
  /** Matches item or option names, any case */
  item: string;
  /** Matches the sale's notes, its customer's name or its walk-in's name, any case */
  notes: string;
  page: number;
  size: number;
};

/** The URL keys for the search boxes, so pages and links use the same names */
export const SEARCH_KEYS = ["receipt", "method", "staff", "item", "notes"] as const;

export function parseTransactionParams(
  raw: RawSearchParams,
  today?: string,
  /** The saved payment method list (the Method box takes any of them, on or off) */
  methods: readonly PayMethod[] = SEED_METHODS,
): TransactionFilters {
  const { from, to } = parseDateRange(raw, today);
  const text = (key: string, max: number) => (firstParam(raw[key]) ?? "").trim().slice(0, max);

  const method = text("method", 20);
  const size = Number(firstParam(raw.size));
  const page = Number(firstParam(raw.page));

  return {
    from,
    to,
    receipt: text("receipt", 10).replace(/\D/g, ""),
    method: methods.some((m) => m.id === method) ? method : "",
    staff: text("staff", 40),
    item: text("item", 60),
    notes: text("notes", 60),
    size: (PAGE_SIZES as readonly number[]).includes(size) ? size : PAGE_SIZES[0],
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

// ---------- Notes ----------

/**
 * The notes to show for a sale ("" = none). Sales saved since order notes
 * existed carry `notes` (even "" when the cashier cleared them). Older
 * sales only have notes if they were parked, in `parked.notes`.
 */
export function saleNotes(sale: Pick<Sale, "notes" | "parked">): string {
  return sale.notes !== undefined ? sale.notes : (sale.parked?.notes ?? "");
}

// ---------- Search and pages ----------

/** Each staff name on the sale once, in the order they appear */
export function saleStaff(sale: Sale): string[] {
  return [...new Set(sale.lines.map((line) => line.staff).filter((s): s is string => !!s))];
}

/** Sales matching the search boxes, newest first. */
export function filterSales(sales: Sale[], f: TransactionFilters): Sale[] {
  const item = f.item.toLowerCase();
  const notes = f.notes.toLowerCase();
  return (
    sales
      .filter((sale) => !f.receipt || String(sale.receiptNo).includes(f.receipt))
      // A split sale matches either of its methods
      .filter((sale) => !f.method || salePayments(sale).some((p) => p.method === f.method))
      .filter((sale) => !f.staff || saleStaff(sale).includes(f.staff))
      .filter(
        (sale) =>
          !item ||
          sale.lines.some(
            (line) => line.name.toLowerCase().includes(item) || line.optionLabel.toLowerCase().includes(item),
          ),
      )
      // Notes box: what was typed in Notes, the linked customer's name, or the walk-in's name
      .filter(
        (sale) =>
          !notes ||
          saleNotes(sale).toLowerCase().includes(notes) ||
          (sale.customer?.name ?? "").toLowerCase().includes(notes) ||
          (sale.walkInContact?.name ?? "").toLowerCase().includes(notes),
      )
      .sort((a, b) => b.receiptNo - a.receiptNo)
  );
}

export type Page<T> = {
  rows: T[];
  /** The page actually shown (a too-high page number is pulled back) */
  page: number;
  pageCount: number;
  total: number;
};

export function paginate<T>(rows: T[], page: number, size: number): Page<T> {
  const pageCount = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(Math.max(1, page), pageCount);
  return {
    rows: rows.slice((current - 1) * size, current * size),
    page: current,
    pageCount,
    total: rows.length,
  };
}

// ---------- Hourly / Daily / Monthly totals ----------

export type SummaryRow = {
  key: string;
  label: string;
  /** Number of sales (refunded ones not counted) */
  count: number;
  discounts: number;
  net: number;
  /** By method id; a method with no sales in the row is missing (read it as 0) */
  byMethod: Record<PaymentMethod, number>;
};

const emptyRow = (key: string, label: string): SummaryRow => ({
  key,
  label,
  count: 0,
  discounts: 0,
  net: 0,
  byMethod: {},
});

/** A row's amount for one method (0 when it had none) */
export const methodAmount = (row: SummaryRow, method: PaymentMethod) => row.byMethod[method] ?? 0;

function addSale(row: SummaryRow, sale: Sale) {
  row.count += 1;
  row.discounts = roundMoney(row.discounts + sale.discount);
  row.net = roundMoney(row.net + sale.total);
  // A split sale adds each part to its own method (₱40 Cash + ₱400 GCash)
  for (const part of salePayments(sale)) {
    row.byMethod[part.method] = roundMoney((row.byMethod[part.method] ?? 0) + part.amount);
  }
}

function periodOf(sale: Sale, view: SalesView): { key: string; label: string } {
  const at = new Date(sale.createdAt);
  const day = getShopToday(at); // Manila date
  if (view === "hourly") {
    const hour = getShopHour(at);
    return { key: String(hour).padStart(2, "0"), label: formatHour(hour) };
  }
  if (view === "daily") return { key: day, label: `${formatShortDay(day)}, ${day.slice(0, 4)}` };
  return { key: day.slice(0, 7), label: formatMonth(day.slice(0, 7)) };
}

/**
 * One row per hour, day or month that had sales, plus a total row.
 * Hourly adds up the same hour across all days in the range (like the
 * Dashboard chart). Refunded sales are left out.
 */
export function summarizeSales(sales: Sale[], view: SalesView): { rows: SummaryRow[]; total: SummaryRow } {
  const rows = new Map<string, SummaryRow>();
  const total = emptyRow("total", "Total");

  for (const sale of sales) {
    if (sale.refund) continue;
    const { key, label } = periodOf(sale, view);
    if (!rows.has(key)) rows.set(key, emptyRow(key, label));
    addSale(rows.get(key) as SummaryRow, sale);
    addSale(total, sale);
  }

  return { rows: [...rows.values()].sort((a, b) => a.key.localeCompare(b.key)), total };
}

// ---------- CSV ----------

type Cell = string | number | null | undefined;

function csvCell(value: Cell): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(value);
  // A cell starting with = + - @ is run as a formula by Excel. Refund
  // reasons are typed by people, so such text gets a ' in front.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(rows: Cell[][]): string {
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

const timeFormatter = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Manila",
});

/** "Cash 40.00; GCash 400.00 (ref 1012…)" for the CSV: every part with its detail (names as saved on the sale) */
function paymentPartsText(sale: Sale): string {
  return salePayments(sale)
    .map(
      (p) =>
        `${p.name} ${p.amount.toFixed(2)}${p.paymentRef ? ` (ref ${p.paymentRef})` : ""}${p.cardLast4 ? ` (card ending ${p.cardLast4})` : ""}`,
    )
    .join("; ");
}

/** Details tab: one row per sale. `withBranch` (All branches): a Branch column at the end. */
export function salesToCsv(sales: Sale[], withBranch = false): string {
  return toCsv([
    [
      "Receipt No",
      "Date",
      "Time",
      "Lines",
      "Subtotal",
      "Discount",
      "Total",
      "Method",
      "Payment Parts",
      "Cash Received",
      "Change",
      "Cashier",
      "Staff",
      "Status",
      "Refund Reason",
      "Refund Approved By",
      ...(withBranch ? ["Branch"] : []),
    ],
    ...sales.map((s) => [
      s.receiptNo,
      getShopToday(new Date(s.createdAt)),
      timeFormatter.format(new Date(s.createdAt)),
      s.lines.length,
      s.subtotal,
      s.discount,
      s.total,
      saleMethodLabel(s),
      paymentPartsText(s),
      s.cashReceived,
      s.change,
      s.cashier?.name ?? "",
      saleStaff(s).join(" / "),
      s.refund ? "Refunded" : "Paid",
      s.refund?.reason ?? "",
      s.refund?.approvedBy?.name ?? "",
      ...(withBranch ? [s.branchName] : []),
    ]),
  ]);
}

/**
 * Hourly / Daily / Monthly tab: the totals table, with its Total row. One
 * column per payment method in the list (on or off), headed with its name now.
 */
export function summaryToCsv(
  summary: { rows: SummaryRow[]; total: SummaryRow },
  view: SalesView,
  methods: readonly PayMethod[] = SEED_METHODS,
): string {
  const first = view === "hourly" ? "Hour" : view === "daily" ? "Day" : "Month";
  const line = (r: SummaryRow): Cell[] => [
    r.label,
    r.count,
    r.discounts,
    r.net,
    ...methods.map((m) => methodAmount(r, m.id)),
  ];
  return toCsv([
    [first, "Sales", "Discounts", "Net Sales", ...methods.map((m) => m.name)],
    ...summary.rows.map(line),
    line(summary.total),
  ]);
}
