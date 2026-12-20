// Customers — TEMPORARY STORE: data/customers.json (see lib/data/store.ts).
//
// Server only. Holds personal data (phone, email, location): the file is
// git-ignored with the rest of data/ and must never be shared.
// Rules: lib/customers.ts. Orders and Total spent come from sales.json:
// sales linked to the customer (sale.customer.id), refunded ones left out.
import { randomBytes } from "node:crypto";
import { customerPhoneProblem, roundMoney } from "@/lib/cart";
import {
  checkCustomer,
  checkCustomerChanges,
  checkPrior,
  type CustomerChange,
  type CustomerFields,
  matchesCustomerSearch,
  phoneDigits,
  type Customer,
  type CustomerInput,
  type CustomerWithStats,
} from "@/lib/customers";
import type { RequestBefore } from "@/lib/requests";
import type { StaffRef } from "@/lib/staff-rules";
import { CUSTOMER_IMPORT_MAX_ROWS, phoneKey } from "@/lib/customer-import";
import { tidyFileName } from "@/lib/other-expenses";
import { readSales, type Sale } from "./sales";
import { dataFile, readJson, runExclusive, writeJson } from "./store";

const CUSTOMERS_FILE = dataFile("customers.json");

export const readCustomers = () => readJson<Customer[]>(CUSTOMERS_FILE, []);

export async function getCustomer(id: unknown): Promise<Customer | undefined> {
  if (typeof id !== "string" || !id) return undefined;
  return (await readCustomers()).find((c) => c.id === id);
}

/** Orders and Total spent per customer id, from non-refunded linked sales. */
export function customerStats(sales: Sale[]): Map<string, { orders: number; spent: number }> {
  const stats = new Map<string, { orders: number; spent: number }>();
  for (const sale of sales) {
    if (!sale.customer || sale.refund) continue;
    const s = stats.get(sale.customer.id) ?? { orders: 0, spent: 0 };
    s.orders += 1;
    s.spent = roundMoney(s.spent + sale.total);
    stats.set(sale.customer.id, s);
  }
  return stats;
}

/** Totals shown everywhere: "Before this POS" (prior) + this POS's linked sales */
export function withTotals(c: Customer, stats: Map<string, { orders: number; spent: number }>): CustomerWithStats {
  const pos = stats.get(c.id) ?? { orders: 0, spent: 0 };
  return {
    ...c,
    posOrders: pos.orders,
    posSpent: pos.spent,
    orders: (c.prior?.orders ?? 0) + pos.orders,
    spent: roundMoney((c.prior?.spent ?? 0) + pos.spent),
  };
}

export const SEARCH_LIMIT = 20;

/**
 * Register search, with Orders and Total spent. An empty search lists the
 * most recently added customers. At most SEARCH_LIMIT results.
 */
export async function searchCustomers(query: string, limit: number = SEARCH_LIMIT): Promise<CustomerWithStats[]> {
  const [customers, sales] = await Promise.all([readCustomers(), readSales()]);
  const stats = customerStats(sales);
  const q = query.trim();
  return customers
    .filter((c) => !c.archived) // archived customers can't be picked at the Register
    .filter((c) => matchesCustomerSearch(c, q))
    .sort((a, b) => (q ? a.name.localeCompare(b.name) : b.createdAt.localeCompare(a.createdAt)))
    .slice(0, limit)
    .map((c) => withTotals(c, stats));
}

export type AddCustomerResult =
  | { ok: true; customer: Customer }
  /** `field` = the box the problem is in, when it is one box */
  | { ok: false; error: string; field?: keyof CustomerFields };

/** Why this phone can't be used: another customer already has it. null = free. */
function phoneTaken(customers: readonly Customer[], phone: string): string | null {
  const digits = phoneDigits(phone);
  const same = customers.find((c) => phoneDigits(c.phone) === digits);
  if (!same) return null;
  return same.archived
    ? `${same.name} (archived) already has the phone number ${same.phone}. Ask a manager to restore them on the Customers page.`
    : `${same.name} already has the phone number ${same.phone}. Search for them instead.`;
}

/** Adds a customer. A phone number already used by someone else is refused. */
export function addCustomer(input: CustomerInput, by: StaffRef, now: Date = new Date()): Promise<AddCustomerResult> {
  return runExclusive<AddCustomerResult>(async () => {
    const checked = checkCustomer(input);
    if (!checked.ok) return checked;
    const customers = await readCustomers();
    const taken = phoneTaken(customers, checked.fields.phone);
    if (taken) return { ok: false, field: "phone", error: taken };
    const at = now.toISOString();
    const customer: Customer = {
      id: randomBytes(8).toString("hex"),
      ...checked.fields,
      createdAt: at,
      createdBy: by,
      updatedAt: at,
    };
    await writeJson(CUSTOMERS_FILE, [...customers, customer]);
    return { ok: true, customer };
  });
}

/**
 * Register: gives a phone number to a customer saved without one (before
 * decision 0050). Only fills an EMPTY phone; changing one stays with the
 * Customers page (decision 0029).
 */
export function addMissingPhone(id: unknown, rawPhone: unknown, by: StaffRef, now: Date = new Date()): Promise<AddCustomerResult> {
  return runExclusive<AddCustomerResult>(async () => {
    const phone = typeof rawPhone === "string" ? rawPhone.trim().replace(/\s+/g, " ") : "";
    const problem = customerPhoneProblem(phone);
    if (problem) return { ok: false, field: "phone", error: problem };
    const customers = await readCustomers();
    const index = customers.findIndex((c) => c.id === id);
    if (index === -1) return { ok: false, error: "That customer was not found. Go back to search and pick them again." };
    const current = customers[index];
    if (current.phone) {
      return { ok: false, error: `${current.name} already has the phone number ${current.phone}. Go back to search and pick them again.` };
    }
    const taken = phoneTaken(customers, phone);
    if (taken) return { ok: false, field: "phone", error: taken };
    const updated = customers.slice();
    updated[index] = { ...current, phone, updatedAt: now.toISOString(), updatedBy: by };
    await writeJson(CUSTOMERS_FILE, updated);
    return { ok: true, customer: updated[index] };
  });
}

// ---------- Customers page (managers) ----------

/** Everyone with Orders and Total spent, archived ones included (the page filters). A–Z. */
export async function listCustomersWithStats(): Promise<CustomerWithStats[]> {
  const [customers, sales] = await Promise.all([readCustomers(), readSales()]);
  const stats = customerStats(sales);
  return customers.map((c) => withTotals(c, stats)).sort((a, b) => a.name.localeCompare(b.name));
}

/** When the customer list was last changed, and by whom (for "Last updated …"). */
export function lastChange(customers: Customer[]): { at: string; by: string } | null {
  let latest: { at: string; by: string } | null = null;
  for (const c of customers) {
    const candidates = [
      { at: c.updatedAt, by: (c.updatedBy ?? c.createdBy).name },
      ...(c.archived ? [{ at: c.archived.at, by: c.archived.by.name }] : []),
      ...(c.prior ? [{ at: c.prior.at, by: c.prior.by.name }] : []),
    ];
    for (const x of candidates) if (!latest || x.at > latest.at) latest = x;
  }
  return latest;
}

/** `before` = the changed customers as they were (new ones aren't in it) */
export type SaveCustomersResult = { ok: true; saved: number; before: Customer[] } | { ok: false; errors: Record<string, string> };

/**
 * Customers page → Save Changes. All or nothing: every row is checked
 * (checkCustomerChanges) and, if any has a problem, nothing is saved and
 * each problem comes back under its row key.
 */
export function saveCustomerChanges(changes: CustomerChange[], by: StaffRef, now: Date = new Date()): Promise<SaveCustomersResult> {
  return runExclusive<SaveCustomersResult>(async () => {
    const customers = await readCustomers();
    const checked = checkCustomerChanges(customers, changes);
    if (!checked.ok) return checked;
    const at = now.toISOString();
    const updated = customers.slice();
    for (const row of checked.rows) {
      if (row.id) {
        const index = updated.findIndex((c) => c.id === row.id);
        updated[index] = { ...updated[index], ...row.fields, updatedAt: at, updatedBy: by };
      } else {
        updated.push({ id: randomBytes(8).toString("hex"), ...row.fields, createdAt: at, createdBy: by, updatedAt: at });
      }
    }
    await writeJson(CUSTOMERS_FILE, updated);
    const changed = new Set(checked.rows.map((row) => row.id));
    return { ok: true, saved: checked.rows.length, before: customers.filter((c) => changed.has(c.id)) };
  });
}

export type ArchiveResult = { ok: true; customer: Customer } | { ok: false; error: string };

/** Archive (true) or restore (false) one customer. Saved straight away. */
export function setCustomerArchived(id: unknown, archive: boolean, by: StaffRef, now: Date = new Date()): Promise<ArchiveResult> {
  return runExclusive<ArchiveResult>(async () => {
    const customers = await readCustomers();
    const index = customers.findIndex((c) => c.id === id);
    if (index === -1) return { ok: false, error: "That customer was not found. Reload the page." };
    const current = customers[index];
    if (Boolean(current.archived) === archive) {
      return { ok: false, error: archive ? "That customer is already archived." : "That customer isn't archived." };
    }
    const updated = customers.slice();
    updated[index] = { ...current, archived: archive ? { at: now.toISOString(), by } : null };
    await writeJson(CUSTOMERS_FILE, updated);
    return { ok: true, customer: updated[index] };
  });
}

export type PriorResult = { ok: true; customer: Customer; before: { orders: number; spent: number } } | { ok: false; error: string };

/**
 * Customers page → Edit: set "Before this POS" orders and amount spent
 * (old system / import). Saved straight away; records who and when.
 */
export function setCustomerPrior(id: unknown, rawOrders: unknown, rawSpent: unknown, by: StaffRef, now: Date = new Date()): Promise<PriorResult> {
  return runExclusive<PriorResult>(async () => {
    const checked = checkPrior(rawOrders, rawSpent);
    if (!checked.ok) return checked;
    const customers = await readCustomers();
    const index = customers.findIndex((c) => c.id === id);
    if (index === -1) return { ok: false, error: "That customer was not found. Reload the page." };
    const updated = customers.slice();
    updated[index] = { ...customers[index], prior: { orders: checked.orders, spent: checked.spent, at: now.toISOString(), by } };
    await writeJson(CUSTOMERS_FILE, updated);
    const old = customers[index].prior;
    return { ok: true, customer: updated[index], before: { orders: old?.orders ?? 0, spent: old?.spent ?? 0 } };
  });
}

/**
 * Requests → Revert on a customer change: puts the old values back, only
 * while the customer still has exactly the values the request gave them.
 */
export function revertCustomerChange(id: string, asked: RequestBefore, before: RequestBefore, by: StaffRef, now: Date = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  return runExclusive<{ ok: true } | { ok: false; error: string }>(async () => {
    const customers = await readCustomers();
    const index = customers.findIndex((c) => c.id === id);
    if (index === -1) return { ok: false, error: "That customer was not found. Reload the page." };
    const current = customers[index];
    const at = now.toISOString();
    const changedSince = { ok: false as const, error: "That customer was changed again after this request, so reverting would lose the newer change. Fix it on the Customers page instead." };
    let updated: Customer;
    if (asked.kind === "customerTotals" && before.kind === "customerTotals") {
      if ((current.prior?.orders ?? 0) !== asked.orders || (current.prior?.spent ?? 0) !== asked.spent) return changedSince;
      updated = { ...current, prior: { orders: before.orders, spent: before.spent, at, by } };
    } else if (asked.kind === "customerEdit" && before.kind === "customerEdit") {
      const fields = Object.keys(asked.details) as (keyof typeof asked.details)[];
      if (fields.some((f) => (current[f] ?? "") !== asked.details[f])) return changedSince;
      // The same checks as saving: the old phone may belong to someone else by now
      const checked = checkCustomerChanges(customers, [{ key: id, id, fields: before.details }]);
      if (!checked.ok) return { ok: false, error: checked.errors[id] ?? "The old details could not be saved." };
      updated = { ...current, ...checked.rows[0].fields, updatedAt: at, updatedBy: by };
    } else {
      return { ok: false, error: "That change could not be read." };
    }
    const next = customers.slice();
    next[index] = updated;
    await writeJson(CUSTOMERS_FILE, next);
    return { ok: true };
  });
}

// ---------- Customers → Upload file (decision 0047) ----------

export type ImportCustomersResult = { ok: true; added: number; updated: number } | { ok: false; error: string };

/**
 * Saves the ticked rows of an upload. All or nothing: every row is checked
 * and matched again here (same phone, any format = update; otherwise new).
 * An update fills the customer's EMPTY email and notes and sets Before
 * this POS when the file gave it; name, phone, location and anything
 * typed stay. Archived customers are updated and stay archived.
 */
export function importCustomers(rawFileName: unknown, rawRows: unknown, by: StaffRef, now: Date = new Date()): Promise<ImportCustomersResult> {
  return runExclusive<ImportCustomersResult>(async () => {
    if (!Array.isArray(rawRows) || rawRows.length === 0) return { ok: false, error: "Tick at least one row to save." };
    if (rawRows.length > CUSTOMER_IMPORT_MAX_ROWS) {
      return { ok: false, error: `Upload at most ${CUSTOMER_IMPORT_MAX_ROWS} rows at a time.` };
    }
    const fileName = tidyFileName(rawFileName);
    const customers = await readCustomers();
    const byPhone = new Map(customers.filter((c) => phoneKey(c.phone)).map((c) => [phoneKey(c.phone), c.id]));
    const at = now.toISOString();
    const stamp = { fileName, at, by };
    const updated = customers.slice();
    const seen = new Set<string>();
    let added = 0;
    let changed = 0;
    for (const [n, raw] of rawRows.entries()) {
      const r = (raw ?? {}) as Record<string, unknown>;
      const checked = checkCustomer({ name: r.name, phone: r.phone, location: r.location, email: r.email, notes: r.notes });
      if (!checked.ok) return { ok: false, error: `Row ${n + 1}: ${checked.error} Nothing was saved.` };
      let prior: { orders: number; spent: number } | null = null;
      if ((r.orders !== null && r.orders !== undefined) || (r.spent !== null && r.spent !== undefined)) {
        const p = checkPrior(r.orders ?? "", r.spent ?? "");
        if (!p.ok) return { ok: false, error: `Row ${n + 1}: ${p.error} Nothing was saved.` };
        prior = { orders: p.orders, spent: p.spent };
      }
      const f = checked.fields;
      const key = phoneKey(f.phone);
      if (key) {
        if (seen.has(key)) return { ok: false, error: `Row ${n + 1}: the phone ${f.phone} is in the file twice. Nothing was saved.` };
        seen.add(key);
      }
      const matchId = key ? byPhone.get(key) : undefined;
      if (matchId) {
        const i = updated.findIndex((c) => c.id === matchId);
        const c = updated[i];
        updated[i] = {
          ...c,
          email: c.email || f.email,
          notes: c.notes || f.notes,
          ...(prior ? { prior: { ...prior, at, by } } : {}),
          updatedAt: at,
          updatedBy: by,
          imported: stamp,
        };
        changed++;
      } else {
        updated.push({
          id: randomBytes(8).toString("hex"),
          ...f,
          createdAt: at,
          createdBy: by,
          updatedAt: at,
          ...(prior ? { prior: { ...prior, at, by } } : {}),
          imported: stamp,
        });
        added++;
      }
    }
    await writeJson(CUSTOMERS_FILE, updated);
    return { ok: true, added, updated: changed };
  });
}
