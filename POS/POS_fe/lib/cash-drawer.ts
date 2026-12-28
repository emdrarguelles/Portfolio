// Cash Drawer rules that the browser can use too (no file access): what an
// entry looks like, input checks, and how the drawer adds up. The server
// checks everything again (lib/data/cash-drawer.ts).
//
//   Cash In Drawer = Starting Cash + Cash Added + Cash Sales − Cash Expenses
//
// - Cash Sales = the Cash paid on that day (a split sale: only its Cash part),
//   minus the Cash part of sales refunded on
//   that day (a refund counts on the day the money was given back).
// - Non-Cash Expenses (paid by GCash, the owner, …) are listed but don't
//   change the drawer.
// - Starting Cash of a day = what was in the drawer at the end of the day
//   before, unless someone changed it (with a reason, e.g. money taken out
//   overnight). The first day ever starts at ₱0.
import { roundMoney } from "./cart";
import { addDays, getShopToday } from "./date";
import type { StaffRef } from "./staff-rules";

export type EntryKind = "cashAdded" | "expense";
export type PaidWith = "cash" | "nonCash";

export const PAID_WITH_LABEL: Record<PaidWith, string> = { cash: "Cash", nonCash: "Non-Cash" };
export const isPaidWith = (v: unknown): v is PaidWith => v === "cash" || v === "nonCash";

export type EntryField = "amount" | "name" | "paidWith";
export const ENTRY_FIELD_LABEL: Record<EntryField, string> = { amount: "amount", name: "name", paidWith: "paid with" };

export type EntryChange = { field: EntryField; from: string | number; to: string | number };

export type EntryEdit = { at: string; by: StaffRef; reason: string; changes: EntryChange[] };

export type DrawerEntry = {
  id: string;
  kind: EntryKind;
  amount: number;
  /** Expense name, or the remarks of a cash added (may be "") */
  name: string;
  /** Always "cash" for cash added */
  paidWith: PaidWith;
  /** ISO time it was added (the day it counts on) */
  at: string;
  addedBy: StaffRef;
  branchId: number;
  branchName: string;
  /** Manager-approved changes, oldest first */
  edits: EntryEdit[];
  /** Deleted entries are kept, marked, and no longer counted */
  deleted: { at: string; by: StaffRef; reason: string } | null;
  /** Deletes that were taken back (Requests → Revert, decision 0058) */
  revertedDeletes?: {
    deleted: { at: string; by: StaffRef; reason: string };
    at: string;
    by: StaffRef;
    reason: string;
  }[];
};

/** A Starting Cash change for one day. The latest one for a day wins. */
export type StartingCashSet = {
  /** "YYYY-MM-DD" (Manila) */
  day: string;
  amount: number;
  /** What Starting Cash was before this change */
  previous: number;
  at: string;
  by: StaffRef;
  reason: string;
  /** The branch whose drawer it is; missing = saved before each branch had its own drawer (counts for branch 1) */
  branchId?: number;
};

export const AMOUNT_MAX = 1_000_000;
export const NAME_MAX = 60;
export const REMARKS_MAX = 120;
export const REASON_MIN = 3;
export const REASON_MAX = 200;

// ---------- Input checks ----------

/** "1,250.50" or 1250.5 → 1250.5; null if it isn't a money amount (max 2 decimals). */
export function parseAmount(value: unknown): number | null {
  const text =
    typeof value === "number" ? String(value) : typeof value === "string" ? value.trim().replace(/,/g, "") : "";
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const amount = Number(text);
  return Number.isFinite(amount) ? roundMoney(amount) : null;
}

/** Why an amount can't be used, or null. Starting Cash may be ₱0; entries can't. */
export function amountProblem(value: unknown, allowZero = false): string | null {
  const amount = parseAmount(value);
  if (amount === null) return "Enter an amount in pesos, like 250 or 250.50.";
  if (!allowZero && amount <= 0) return "The amount must be more than ₱0.";
  if (amount > AMOUNT_MAX) return "That amount is too large. Check the number.";
  return null;
}

export function tidyText(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

export type EntryInput = { amount: unknown; name: unknown; paidWith: unknown };

/** Checks a new or edited entry; returns the clean values or a problem. */
export function checkEntry(
  kind: EntryKind,
  input: EntryInput,
): { ok: true; amount: number; name: string; paidWith: PaidWith } | { ok: false; error: string } {
  const issue = amountProblem(input.amount);
  if (issue) return { ok: false, error: issue };
  const name = tidyText(input.name);
  if (kind === "expense") {
    if (!name) return { ok: false, error: "Enter the expense name." };
    if (name.length > NAME_MAX) return { ok: false, error: `Keep the expense name under ${NAME_MAX} characters.` };
    if (!isPaidWith(input.paidWith)) return { ok: false, error: "Choose Cash or Non-Cash." };
    return { ok: true, amount: parseAmount(input.amount)!, name, paidWith: input.paidWith };
  }
  if (name.length > REMARKS_MAX) return { ok: false, error: `Keep the remarks under ${REMARKS_MAX} characters.` };
  return { ok: true, amount: parseAmount(input.amount)!, name, paidWith: "cash" };
}

export function reasonProblem(reason: string): string | null {
  if (reason.length < REASON_MIN) return "Type a reason (at least 3 letters).";
  if (reason.length > REASON_MAX) return `Keep the reason under ${REASON_MAX} characters.`;
  return null;
}

/** What an edit would change, field by field (empty = nothing). */
export function entryChanges(
  entry: DrawerEntry,
  next: { amount: number; name: string; paidWith: PaidWith },
): EntryChange[] {
  const changes: EntryChange[] = [];
  if (next.amount !== entry.amount) changes.push({ field: "amount", from: entry.amount, to: next.amount });
  if (next.name !== entry.name) changes.push({ field: "name", from: entry.name, to: next.name });
  if (entry.kind === "expense" && next.paidWith !== entry.paidWith) {
    changes.push({ field: "paidWith", from: entry.paidWith, to: next.paidWith });
  }
  return changes;
}

// ---------- Adding up ----------

/**
 * Only what the drawer needs from a sale: its Cash part (the whole total for
 * a Cash sale, the Cash part of a split, 0 for any other method).
 */
export type DrawerSale = {
  cash: number;
  /** Its other parts by payment method id, e.g. { GCash: 400 } (for the non-cash boxes; not in the drawer) */
  nonCash?: Record<string, number>;
  createdAt: string;
  refundAt?: string;
};

export type DrawerSummary = {
  /** Starting Cash of the From day */
  startingCash: number;
  /** The change that set it, if someone changed it for that day */
  startingCashSet: StartingCashSet | null;
  cashAdded: number;
  /** Cash sales minus cash refunds, in the range */
  cashSales: number;
  /** Cash refunds already taken off cashSales (shown so the number can be checked) */
  cashRefunds: number;
  cashExpenses: number;
  nonCashExpenses: number;
  /**
   * Sales by every method other than Cash in the range, after their
   * refunds, only the methods with any (by method id, in the order first
   * met; the page puts them in list order). For reference: NOT in the drawer.
   */
  nonCashSales: { method: string; amount: number }[];
  /**
   * Starting Cash changes on days AFTER the From day: the drawer was changed
   * between days. They're part of Cash In Drawer, so the page names them.
   */
  laterStartChanges: { day: string; change: number }[];
  /** What should be in the drawer at the end of the To day */
  cashInDrawer: number;
};

const dayOf = (iso: string) => getShopToday(new Date(iso));

type DayMoves = {
  cashAdded: number;
  cashSales: number;
  cashRefunds: number;
  cashExpenses: number;
  nonCashExpenses: number;
  /** Non-cash sales by method id, net of that method's refunds on the refund day (not in the drawer) */
  nonCash: Map<string, number>;
};
const emptyDay = (): DayMoves => ({
  cashAdded: 0,
  cashSales: 0,
  cashRefunds: 0,
  cashExpenses: 0,
  nonCashExpenses: 0,
  nonCash: new Map(),
});

const addTo = (map: Map<string, number>, key: string, amount: number) => map.set(key, (map.get(key) ?? 0) + amount);

/** Non-zero amounts, rounded, in the order first met */
const nonZero = (map: Map<string, number>) =>
  [...map.entries()].map(([method, amount]) => ({ method, amount: roundMoney(amount) })).filter((x) => x.amount !== 0);

function movesByDay(entries: DrawerEntry[], sales: DrawerSale[]): Map<string, DayMoves> {
  const days = new Map<string, DayMoves>();
  const day = (d: string) => days.get(d) ?? (days.set(d, emptyDay()), days.get(d)!);
  for (const e of entries) {
    if (e.deleted) continue;
    const m = day(dayOf(e.at));
    if (e.kind === "cashAdded") m.cashAdded += e.amount;
    else if (e.paidWith === "cash") m.cashExpenses += e.amount;
    else m.nonCashExpenses += e.amount;
  }
  for (const s of sales) {
    // Non-cash parts: counted on the paid day, taken off on the refund day
    for (const [method, amount] of Object.entries(s.nonCash ?? {})) {
      if (!(amount > 0)) continue;
      addTo(day(dayOf(s.createdAt)).nonCash, method, amount);
      if (s.refundAt) addTo(day(dayOf(s.refundAt)).nonCash, method, -amount);
    }
    if (s.cash <= 0) continue;
    day(dayOf(s.createdAt)).cashSales += s.cash;
    // A refund gives back the Cash part only, on the refund day
    if (s.refundAt) day(dayOf(s.refundAt)).cashRefunds += s.cash;
  }
  return days;
}

/** Net change of the drawer during one day. */
const dayNet = (m: DayMoves | undefined) => (m ? m.cashAdded + m.cashSales - m.cashRefunds - m.cashExpenses : 0);

/** The latest Starting Cash change per day. */
function latestSets(sets: StartingCashSet[]): Map<string, StartingCashSet> {
  const byDay = new Map<string, StartingCashSet>();
  for (const s of [...sets].sort((a, b) => a.at.localeCompare(b.at))) byDay.set(s.day, s);
  return byDay;
}

/**
 * Starting Cash of `target`: walk day by day from the first day anything
 * happened. `carried` = what the day before left (before any change on
 * `target` itself); `start` = after that change.
 */
function walk(target: string, moves: Map<string, DayMoves>, sets: Map<string, StartingCashSet>) {
  const known = [...moves.keys(), ...sets.keys()].filter((d) => d < target).sort();
  let day = known[0] ?? target;
  let start = 0;
  let carried = 0;
  for (;;) {
    carried = start;
    const set = sets.get(day);
    if (set) start = set.amount;
    if (day >= target) return { start: roundMoney(start), carried: roundMoney(carried), set: set ?? null };
    start += dayNet(moves.get(day));
    day = addDays(day, 1);
  }
}

/** The drawer for the Manila days `from`–`to` (inclusive). */
export function summarizeDrawer(
  entries: DrawerEntry[],
  sales: DrawerSale[],
  sets: StartingCashSet[],
  from: string,
  to: string,
): DrawerSummary {
  const moves = movesByDay(entries, sales);
  const setByDay = latestSets(sets);
  const first = walk(from, moves, setByDay);

  const sum = emptyDay();
  const laterStartChanges: { day: string; change: number }[] = [];
  let drawer = first.start;
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const set = setByDay.get(day);
    if (day !== from && set) {
      laterStartChanges.push({ day, change: roundMoney(set.amount - drawer) });
      drawer = set.amount;
    }
    const m = moves.get(day);
    if (m) {
      sum.cashAdded += m.cashAdded;
      sum.cashSales += m.cashSales;
      sum.cashRefunds += m.cashRefunds;
      sum.cashExpenses += m.cashExpenses;
      sum.nonCashExpenses += m.nonCashExpenses;
      for (const [method, amount] of m.nonCash) addTo(sum.nonCash, method, amount);
    }
    drawer += dayNet(m);
  }

  return {
    startingCash: first.start,
    startingCashSet: first.set,
    cashAdded: roundMoney(sum.cashAdded),
    cashSales: roundMoney(sum.cashSales - sum.cashRefunds),
    cashRefunds: roundMoney(sum.cashRefunds),
    cashExpenses: roundMoney(sum.cashExpenses),
    nonCashExpenses: roundMoney(sum.nonCashExpenses),
    nonCashSales: nonZero(sum.nonCash),
    laterStartChanges,
    cashInDrawer: roundMoney(drawer),
  };
}

/**
 * "All branches": each branch's drawer added up (every branch's drawer is
 * summarized on its own first, so each carries its own Starting Cash).
 * Starting Cash changes on later days are added up per day.
 */
export function addDrawers(list: readonly DrawerSummary[]): DrawerSummary {
  const total = (pick: (s: DrawerSummary) => number) => roundMoney(list.reduce((t, s) => t + pick(s), 0));
  const nonCash = new Map<string, number>();
  const later = new Map<string, number>();
  for (const s of list) {
    for (const x of s.nonCashSales) addTo(nonCash, x.method, x.amount);
    for (const c of s.laterStartChanges) later.set(c.day, (later.get(c.day) ?? 0) + c.change);
  }
  return {
    startingCash: total((s) => s.startingCash),
    startingCashSet: null,
    cashAdded: total((s) => s.cashAdded),
    cashSales: total((s) => s.cashSales),
    cashRefunds: total((s) => s.cashRefunds),
    cashExpenses: total((s) => s.cashExpenses),
    nonCashExpenses: total((s) => s.nonCashExpenses),
    nonCashSales: nonZero(nonCash),
    laterStartChanges: [...later.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, change]) => ({ day, change: roundMoney(change) })),
    cashInDrawer: total((s) => s.cashInDrawer),
  };
}
