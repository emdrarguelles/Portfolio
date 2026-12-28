// Customer rules that the browser can use too (no file access): what a
// customer looks like, input checks, and the search match. The server
// checks everything again (lib/data/customers.ts).
//
// A customer can be linked to an order at the Register; the sale (and a
// parked order) keeps a copy of who it was (CustomerRef). Orders and Total
// spent are worked out from the linked sales, refunded ones left out.
import { customerPhoneProblem } from "./cart";
import type { StaffRef } from "./staff-rules";

export type Customer = {
  id: string;
  name: string;
  /** Required and unique (compared by digits only); "" only on customers saved before decision 0050 */
  phone: string;
  location: string;
  email: string;
  notes: string;
  createdAt: string;
  createdBy: StaffRef;
  updatedAt: string;
  /** Who last changed this customer (Customers page); missing until changed there */
  updatedBy?: StaffRef;
  /**
   * Archived customers are hidden from the Register search and the
   * Customers table (unless "Show archived"). Never deleted: past sales
   * keep counting, and an order already linked to them can still be paid.
   */
  archived?: { at: string; by: StaffRef } | null;
  /**
   * "Before this POS": orders and amount spent from the old system (typed
   * on the Customers page with Edit, or imported). Orders / Total spent =
   * these PLUS this POS's own linked sales. Missing = 0 and 0.
   */
  prior?: { orders: number; spent: number; at: string; by: StaffRef };
  /** The last upload that added or updated this customer (Customers → Upload file, decision 0047) */
  imported?: { fileName: string; at: string; by: StaffRef };
};

export const PRIOR_ORDERS_MAX = 100_000;
export const PRIOR_SPENT_MAX = 100_000_000;

/**
 * Checks "Before this POS" figures: orders a whole number from 0, amount
 * spent in pesos from 0 with at most 2 decimals.
 */
export function checkPrior(
  rawOrders: unknown,
  rawSpent: unknown,
): { ok: true; orders: number; spent: number } | { ok: false; error: string } {
  const text = (v: unknown) =>
    typeof v === "number" ? String(v) : typeof v === "string" ? v.trim().replace(/,/g, "") : "";
  const o = text(rawOrders);
  const s = text(rawSpent);
  if (!/^\d+$/.test(o || "0") || Number(o || 0) > PRIOR_ORDERS_MAX) {
    return { ok: false, error: "Enter the number of orders as a whole number (0 or more)." };
  }
  if (!/^\d+(\.\d{1,2})?$/.test(s || "0") || Number(s || 0) > PRIOR_SPENT_MAX) {
    return { ok: false, error: "Enter the amount spent in pesos, like 12500 or 12500.50." };
  }
  return { ok: true, orders: Number(o || 0), spent: Math.round(Number(s || 0) * 100) / 100 };
}

/**
 * The copy kept on a sale or parked order: who it was at the time.
 * location (e.g. "T1 14C", tower + unit) is missing on copies saved before
 * it was added.
 */
export type CustomerRef = { id: string; name: string; phone: string; location?: string };

/** The copy to keep on an order */
export const customerRef = (c: Pick<Customer, "id" | "name" | "phone" | "location">): CustomerRef => ({
  id: c.id,
  name: c.name,
  phone: c.phone,
  location: c.location,
});

/**
 * A customer plus their totals. orders / spent = "Before this POS" (prior)
 * + this POS's linked, non-refunded sales (posOrders / posSpent).
 */
export type CustomerWithStats = Customer & { orders: number; spent: number; posOrders: number; posSpent: number };

export const CUSTOMER_FIELD_MAX = { name: 60, phone: 20, location: 120, email: 100, notes: 150 } as const;
export const CUSTOMER_NAME_MIN = 2;

export type CustomerInput = { name: unknown; phone: unknown; location: unknown; email: unknown; notes: unknown };
export type CustomerFields = Pick<Customer, "name" | "phone" | "location" | "email" | "notes">;

const tidy = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");

/** "0917 123-4567" → "09171234567", for comparing phones */
export const phoneDigits = (phone: string) => phone.replace(/\D/g, "");

// Simple on purpose: something@something.something, no spaces
export const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Checks a customer's fields (name and phone required); returns clean values or the first problem and its field. */
export function checkCustomer(
  input: CustomerInput,
): { ok: true; fields: CustomerFields } | { ok: false; error: string; field: keyof CustomerFields } {
  const fields: CustomerFields = {
    name: tidy(input.name),
    phone: tidy(input.phone),
    location: tidy(input.location),
    email: tidy(input.email).toLowerCase(),
    notes: tidy(input.notes),
  };
  const max = CUSTOMER_FIELD_MAX;
  if (fields.name.length < CUSTOMER_NAME_MIN) return { ok: false, field: "name", error: "Enter the customer's name." };
  if (fields.name.length > max.name)
    return { ok: false, field: "name", error: `Keep the name under ${max.name} characters.` };
  const badPhone = customerPhoneProblem(fields.phone);
  if (badPhone) return { ok: false, field: "phone", error: badPhone };
  if (fields.location.length > max.location)
    return { ok: false, field: "location", error: `Keep the location under ${max.location} characters.` };
  if (fields.email && (fields.email.length > max.email || !EMAIL_SHAPE.test(fields.email))) {
    return { ok: false, field: "email", error: "Enter a valid email, like name@example.com, or leave it empty." };
  }
  if (fields.notes.length > max.notes)
    return { ok: false, field: "notes", error: `Keep the notes under ${max.notes} characters.` };
  return { ok: true, fields };
}

// ---------- Location: RLC Tower 1–3 + unit, or Other ----------
//
// Most customers live in RLC Tower 1–3, so the location is picked as a
// tower + unit and always written the same way: "T1 14C". "Other" is free
// text (e.g. a nearby building). The Customers sheet cell is plain text,
// typed the same way.

export const TOWERS = [
  { code: "T1", label: "RLC Tower 1" },
  { code: "T2", label: "RLC Tower 2" },
  { code: "T3", label: "RLC Tower 3" },
] as const;
export type TowerCode = (typeof TOWERS)[number]["code"];
/** "" = not picked yet; "other" = free text */
export type LocationChoice = TowerCode | "other" | "";

const TOWER_CODES = TOWERS.map((t) => t.code) as readonly string[];

/** Tower + unit → "T1 14C"; Other → the typed text (tidied) */
export function formatLocation(choice: LocationChoice, unitOrText: string): string {
  const text = unitOrText.trim().replace(/\s+/g, " ");
  if (choice === "" || !text) return choice && choice !== "other" ? choice : "";
  return choice === "other" ? text : `${choice} ${text.toUpperCase()}`;
}

/** "T1 14C" → tower T1, unit "14C"; anything else → Other with that text */
export function parseLocation(location: string): { choice: LocationChoice; text: string } {
  const loc = location.trim();
  if (!loc) return { choice: "", text: "" };
  const m = /^(T[1-3])(?:\s+(.*))?$/i.exec(loc);
  if (m && TOWER_CODES.includes(m[1].toUpperCase()))
    return { choice: m[1].toUpperCase() as TowerCode, text: m[2] ?? "" };
  return { choice: "other", text: loc };
}

// ---------- Customers page: saving many rows at once ----------

/** One changed or new row from the Customers table. id null = a new customer. */
export type CustomerChange = { key: string; id: string | null; fields: CustomerInput };
export type CheckedChange = { key: string; id: string | null; fields: CustomerFields };

/**
 * Checks every changed / new row together (all or nothing): each row's
 * fields, and that no two customers end up with the same phone (comparing
 * digits, against everyone not being changed too, archived included).
 * Returns the clean rows, or a message per row key that has a problem.
 */
export function checkCustomerChanges(
  existing: Pick<Customer, "id" | "name" | "phone" | "archived">[],
  changes: CustomerChange[],
): { ok: true; rows: CheckedChange[] } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const rows: CheckedChange[] = [];
  const byId = new Map(existing.map((c) => [c.id, c]));
  const seenKeys = new Set<string>();

  for (const change of changes) {
    if (seenKeys.has(change.key) || (change.id !== null && !byId.has(change.id))) {
      errors[change.key] = "This row could not be matched to a customer. Reload the page.";
      continue;
    }
    seenKeys.add(change.key);
    const checked = checkCustomer(change.fields);
    if (!checked.ok) errors[change.key] = checked.error;
    else rows.push({ key: change.key, id: change.id, fields: checked.fields });
  }

  // Phones after saving: everyone not being changed, plus the changed rows
  const changedIds = new Set(rows.filter((r) => r.id).map((r) => r.id));
  const owner = new Map<string, string>(); // digits → name
  for (const c of existing) {
    const d = phoneDigits(c.phone);
    if (d && !changedIds.has(c.id)) owner.set(d, c.archived ? `${c.name} (archived)` : c.name);
  }
  for (const row of rows) {
    const d = phoneDigits(row.fields.phone);
    if (!d) continue;
    const taken = owner.get(d);
    if (taken !== undefined) errors[row.key] = `The phone number ${row.fields.phone} is already used by ${taken}.`;
    else owner.set(d, row.fields.name);
  }

  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, rows };
}

/**
 * Register search: name contains the text (any case), or the phone contains
 * the digits typed (3 or more digits, so "0917" finds 0917 123 4567).
 */
export function matchesCustomerSearch(customer: Pick<Customer, "name" | "phone">, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (customer.name.toLowerCase().includes(q)) return true;
  const digits = phoneDigits(q);
  return digits.length >= 3 && phoneDigits(customer.phone).includes(digits);
}
