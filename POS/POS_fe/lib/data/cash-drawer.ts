// Cash Drawer — TEMPORARY STORE: data/cash-drawer.json (see lib/data/store.ts).
//
// Server only. Holds the cash added and expense entries, and Starting Cash
// changes. Sales come from sales.json. Rules and adding up: lib/cash-drawer.ts.
//
// Anyone signed in can add. Editing or deleting needs a manager's approval
// (checked by the Server Action BEFORE calling here) and a reason; deleted
// entries are kept, marked, and no longer counted. Nothing is ever removed.
import { randomBytes } from "node:crypto";
import {
  addDrawers,
  amountProblem,
  checkEntry,
  entryChanges,
  parseAmount,
  reasonProblem,
  summarizeDrawer,
  tidyText,
  type DrawerEntry,
  type DrawerSale,
  type DrawerSummary,
  type EntryInput,
  type EntryKind,
  type StartingCashSet,
} from "@/lib/cash-drawer";
import { cashPart, salePayments } from "@/lib/cart";
import { CASH_ID } from "@/lib/payment-methods";
import { getShopToday, isValidDateString } from "@/lib/date";
import type { StaffRef } from "@/lib/staff-rules";
import { readSales, type Sale } from "./sales";
import type { Branch } from "@/lib/branches";
import { OLDEST_BRANCH_ID, branchIdsFor, inBranchView, type BranchView } from "@/lib/branch-view";
import { dataFile, readJson, runExclusive, writeJson } from "./store";

type DrawerFile = { entries: DrawerEntry[]; startingCash: StartingCashSet[] };

const DRAWER_FILE = dataFile("cash-drawer.json");

const readDrawer = () => readJson<DrawerFile>(DRAWER_FILE, { entries: [], startingCash: [] });

const toDrawerSale = (s: Sale): DrawerSale => ({
  cash: cashPart(s),
  nonCash: salePayments(s)
    .filter((p) => p.method !== CASH_ID)
    .reduce<Record<string, number>>((by, p) => ({ ...by, [p.method]: (by[p.method] ?? 0) + p.amount }), {}),
  createdAt: s.createdAt,
  refundAt: s.refund?.at,
});

export type DrawerView = {
  summary: DrawerSummary;
  /** Entries added on these days (deleted ones included, marked), newest first */
  entries: DrawerEntry[];
};

/** One branch's drawer: its entries, cash sales and Starting Cash changes only */
function branchDrawer(file: DrawerFile, sales: Sale[], branchId: number, from: string, to: string): DrawerSummary {
  const mine = inBranchView(branchId);
  return summarizeDrawer(
    file.entries.filter(mine),
    sales.filter(mine).map(toDrawerSale),
    file.startingCash.filter(mine),
    from,
    to,
  );
}

/**
 * The drawer for `from`–`to`: one branch (`view` = its id), or every
 * branch's drawer added up ("all"; `branches` = the branch list, so a
 * branch with nothing yet still counts).
 */
export async function getDrawerView(
  from: string,
  to: string,
  view: BranchView,
  branches: readonly Branch[] = [],
): Promise<DrawerView> {
  const [file, sales] = await Promise.all([readDrawer(), readSales()]);
  const ids = branchIdsFor(view, branches, [...file.entries, ...sales, ...file.startingCash]);
  const summary =
    view === "all" ? addDrawers(ids.map((id) => branchDrawer(file, sales, id, from, to))) : branchDrawer(file, sales, view, from, to);
  // Newest first; entries saved at the same moment: the one saved later first
  const entries = file.entries
    .filter(inBranchView(view))
    .map((e, order) => ({ e, order }))
    .filter(({ e }) => {
      const day = getShopToday(new Date(e.at));
      return day >= from && day <= to;
    })
    .sort((a, b) => b.e.at.localeCompare(a.e.at) || b.order - a.order)
    .map(({ e }) => e);
  return { summary, entries };
}

export type DrawerResult = { ok: true; entry: DrawerEntry } | { ok: false; error: string };

export function addEntry(
  kind: EntryKind,
  input: EntryInput,
  by: StaffRef,
  /** This tablet's branch */
  branch: Pick<Branch, "id" | "name">,
  now: Date = new Date(),
): Promise<DrawerResult> {
  return runExclusive<DrawerResult>(async () => {
    const checked = checkEntry(kind, input);
    if (!checked.ok) return checked;
    const file = await readDrawer();
    const entry: DrawerEntry = {
      id: randomBytes(8).toString("hex"),
      kind,
      amount: checked.amount,
      name: checked.name,
      paidWith: checked.paidWith,
      at: now.toISOString(),
      addedBy: by,
      branchId: branch.id,
      branchName: branch.name,
      edits: [],
      deleted: null,
    };
    await writeJson(DRAWER_FILE, { ...file, entries: [...file.entries, entry] });
    return { ok: true, entry };
  });
}

/** `approvedBy` = the manager whose PIN the Server Action already checked. */
/** The branch an entry belongs to (older entries without one: branch 1), for PIN approval; null = not found */
export async function entryBranchId(id: unknown): Promise<number | null> {
  const entry = (await readDrawer()).entries.find((e) => e.id === id);
  return entry ? (entry.branchId ?? OLDEST_BRANCH_ID) : null;
}

/** One entry (deleted ones too), e.g. to check a change request; undefined = not found */
export async function getEntry(id: unknown): Promise<DrawerEntry | undefined> {
  return (await readDrawer()).entries.find((e) => e.id === id);
}

export function editEntry(
  id: unknown,
  input: EntryInput,
  rawReason: unknown,
  approvedBy: StaffRef,
  now: Date = new Date(),
): Promise<DrawerResult> {
  return runExclusive<DrawerResult>(async () => {
    const file = await readDrawer();
    const index = file.entries.findIndex((e) => e.id === id);
    if (index === -1) return { ok: false, error: "That entry was not found. Reload the page." };
    const entry = file.entries[index];
    if (entry.deleted) return { ok: false, error: "That entry was deleted, so it can't be changed." };

    const checked = checkEntry(entry.kind, input);
    if (!checked.ok) return checked;
    const changes = entryChanges(entry, checked);
    if (changes.length === 0) return { ok: false, error: "Nothing was changed. Edit a value first." };
    const reason = tidyText(rawReason);
    const issue = reasonProblem(reason);
    if (issue) return { ok: false, error: issue };

    const updated: DrawerEntry = {
      ...entry,
      amount: checked.amount,
      name: checked.name,
      paidWith: checked.paidWith,
      edits: [...entry.edits, { at: now.toISOString(), by: approvedBy, reason, changes }],
    };
    const entries = file.entries.slice();
    entries[index] = updated;
    await writeJson(DRAWER_FILE, { ...file, entries });
    return { ok: true, entry: updated };
  });
}

export function deleteEntry(id: unknown, rawReason: unknown, approvedBy: StaffRef, now: Date = new Date()): Promise<DrawerResult> {
  return runExclusive<DrawerResult>(async () => {
    const file = await readDrawer();
    const index = file.entries.findIndex((e) => e.id === id);
    if (index === -1) return { ok: false, error: "That entry was not found. Reload the page." };
    const entry = file.entries[index];
    if (entry.deleted) return { ok: false, error: "That entry is already deleted." };
    const reason = tidyText(rawReason);
    const issue = reasonProblem(reason);
    if (issue) return { ok: false, error: issue };

    const updated: DrawerEntry = { ...entry, deleted: { at: now.toISOString(), by: approvedBy, reason } };
    const entries = file.entries.slice();
    entries[index] = updated;
    await writeJson(DRAWER_FILE, { ...file, entries });
    return { ok: true, entry: updated };
  });
}

const CHANGED_SINCE = "That entry was changed again after this request, so reverting would lose the newer change. Fix it on the Cash Drawer page instead.";

/**
 * Requests → Revert on an edit: puts back the values from before, as a new
 * edit, so the entry's history shows both. Only while that edit is still the
 * latest one (`madeBy` = when the request was completed).
 */
export function revertEntryEdit(
  id: unknown,
  asked: { amount: number; name: string; paidWith: string },
  madeBy: string,
  reason: string,
  by: StaffRef,
  now: Date = new Date(),
): Promise<DrawerResult> {
  return runExclusive<DrawerResult>(async () => {
    const file = await readDrawer();
    const index = file.entries.findIndex((e) => e.id === id);
    if (index === -1) return { ok: false, error: "That entry was not found. Reload the page." };
    const entry = file.entries[index];
    if (entry.deleted) return { ok: false, error: "That entry was deleted after this request, so it can't be reverted." };
    const last = entry.edits.at(-1);
    const same = entry.amount === asked.amount && entry.name === asked.name && entry.paidWith === asked.paidWith;
    if (!last || last.at > madeBy || !same) return { ok: false, error: CHANGED_SINCE };

    const old = Object.fromEntries(last.changes.map((c) => [c.field, c.from])) as Partial<Pick<DrawerEntry, "amount" | "name" | "paidWith">>;
    const changes = last.changes.map((c) => ({ field: c.field, from: c.to, to: c.from }));
    const updated: DrawerEntry = { ...entry, ...old, edits: [...entry.edits, { at: now.toISOString(), by, reason, changes }] };
    const entries = file.entries.slice();
    entries[index] = updated;
    await writeJson(DRAWER_FILE, { ...file, entries });
    return { ok: true, entry: updated };
  });
}

/** Requests → Revert on a delete: the entry counts again */
export function revertEntryDelete(id: unknown, madeBy: string, reason: string, by: StaffRef, now: Date = new Date()): Promise<DrawerResult> {
  return runExclusive<DrawerResult>(async () => {
    const file = await readDrawer();
    const index = file.entries.findIndex((e) => e.id === id);
    if (index === -1) return { ok: false, error: "That entry was not found. Reload the page." };
    const entry = file.entries[index];
    if (!entry.deleted) return { ok: false, error: "That entry isn't deleted any more." };
    if (entry.deleted.at > madeBy) return { ok: false, error: "That entry was deleted again after this request." };
    const updated: DrawerEntry = {
      ...entry,
      deleted: null,
      revertedDeletes: [...(entry.revertedDeletes ?? []), { deleted: entry.deleted, at: now.toISOString(), by, reason }],
    };
    const entries = file.entries.slice();
    entries[index] = updated;
    await writeJson(DRAWER_FILE, { ...file, entries });
    return { ok: true, entry: updated };
  });
}

export type StartingCashResult = { ok: true; set: StartingCashSet } | { ok: false; error: string };

/** Anyone signed in may change a day's Starting Cash of one branch's drawer, with a reason; it's recorded. */
export function setStartingCash(
  day: unknown,
  rawAmount: unknown,
  rawReason: unknown,
  by: StaffRef,
  /** The branch whose drawer it is (checked by the Server Action) */
  branchId: number,
  now: Date = new Date(),
): Promise<StartingCashResult> {
  return runExclusive<StartingCashResult>(async () => {
    if (!isValidDateString(day)) return { ok: false, error: "Pick a day first." };
    if (day > getShopToday(now)) return { ok: false, error: "Starting Cash can't be set for a day that hasn't come yet." };
    const issue = amountProblem(rawAmount, true);
    if (issue) return { ok: false, error: issue };
    const reason = tidyText(rawReason);
    const reasonIssue = reasonProblem(reason);
    if (reasonIssue) return { ok: false, error: reasonIssue };

    const [file, sales] = await Promise.all([readDrawer(), readSales()]);
    const current = branchDrawer(file, sales, branchId, day, day).startingCash;
    const amount = parseAmount(rawAmount)!;
    if (amount === current) return { ok: false, error: "That's already the Starting Cash." };

    const set: StartingCashSet = { day, amount, previous: current, at: now.toISOString(), by, reason, branchId };
    await writeJson(DRAWER_FILE, { ...file, startingCash: [...file.startingCash, set] });
    return { ok: true, set };
  });
}

/** The Starting Cash changes for one day of the shown branch (or every branch), oldest first (for its history). */
export async function startingCashHistory(day: string, view: BranchView): Promise<StartingCashSet[]> {
  return (await readDrawer()).startingCash
    .filter((s) => s.day === day && inBranchView(view)(s))
    .sort((a, b) => a.at.localeCompare(b.at));
}

/**
 * Reports → P&L: the expenses (cash and non-cash) added on these days for
 * this branch view, not deleted, at their current amount and name.
 */
export async function listDrawerExpenses(
  from: string,
  to: string,
  view: BranchView,
): Promise<{ name: string; amount: number }[]> {
  const file = await readDrawer();
  return file.entries
    .filter((e) => e.kind === "expense" && !e.deleted && inBranchView(view)(e))
    .filter((e) => {
      const day = getShopToday(new Date(e.at));
      return day >= from && day <= to;
    })
    .map((e) => ({ name: e.name, amount: e.amount }));
}
