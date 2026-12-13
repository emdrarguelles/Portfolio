// Customers → Upload file (2026-12-13, decision 0047). Reads a CSV of
// customers (utak's export: Customer, Phone Number, Email Address, Note,
// Transactions, Total Amount Purchase; columns by name, any order, any
// case; only Customer is required) and works out the preview. Plain rules
// (no files): the browser shows the preview, the server checks again.
//
// - utak had no location, so it was typed at the end of the name:
//   "SampleName T1 2C" → name "SampleName", location "T1 2C" (also T1-2C,
//   T2 15A, Tower 1 2C, or just T3). Other names stay whole.
// - Transactions / Total Amount Purchase → "Before this POS" orders and
//   total spent. Blank = not given (an update keeps what was there).
// - Phones match whatever the format: 0917…, +63 917…, 63917… are one.
//   Excel-style cells ="0917…" (how utak writes numbers) are unwrapped.
//
// Each row's status:
// - "new": ticked, added as a new customer
// - "update": same phone as a customer here: ticked; fills their EMPTY
//   email and notes and sets Before this POS; name, phone, location and
//   anything typed stay
// - "maybe": no phone, and a customer with the same name and location
//   and no phone exists: unticked, may be ticked (added as new)
// - "problem": can't be added (reason given), can't be ticked
import { parseCsv } from "./expense-import";
import { checkCustomer, checkPrior, type Customer } from "./customers";

export const CUSTOMER_IMPORT_MAX_ROWS = 5000;
export const CUSTOMER_IMPORT_MAX_BYTES = 3_000_000;

/** A phone for matching: digits only, +63 / 63 at the start read as 0 */
export function phoneKey(phone: string): string {
  const d = phone.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("63")) return `0${d.slice(2)}`;
  if (d.length === 10 && d.startsWith("9")) return `0${d}`;
  return d;
}

/** "SampleName T1 2C" → { name: "SampleName", location: "T1 2C" }; no ending → the name whole, location "" */
export function splitNameLocation(raw: string): { name: string; location: string } {
  const text = raw.trim().replace(/\s+/g, " ");
  const m = /^(.*?)[\s,-]+(?:T|Tower\s*)([1-3])(?:[\s-]+([0-9]{1,3}[A-Za-z]?))?$/i.exec(text);
  if (!m || m[1].trim().length < 2) return { name: text, location: "" };
  return { name: m[1].trim().replace(/[,-]+$/, "").trim(), location: m[3] ? `T${m[2]} ${m[3].toUpperCase()}` : `T${m[2]}` };
}

/** Key for "maybe already here" (no phone): name and location, any case */
const nameKey = (name: string, location: string) => `${name.trim().toLowerCase()}|${location.trim().toLowerCase()}`;

/**
 * A cell as meant, not as Excel keeps it: utak writes numbers that start
 * with 0 as ="09171234567" (so Excel keeps the 0); a leading ' does the
 * same. Both are taken off.
 */
export function cleanCell(raw: string): string {
  const t = raw.trim();
  const formula = /^="(.*)"$/s.exec(t);
  if (formula) return formula[1].replace(/""/g, '"').trim();
  // The same cell when the CSV wasn't quoted: ="0917…" reads as =0917…
  const bare = /^=([+0-9()\s.-]+)$/.exec(t);
  if (bare) return bare[1].trim();
  return t.startsWith("'") ? t.slice(1).trim() : t;
}

/** "₱1,234.50" → "1234.50" (as text, for checkPrior) */
const money = (raw: string) => raw.trim().replace(/^₱\s*/, "").replace(/,/g, "");

export type CustomerImportRow = {
  /** Line in the file (the header is line 1) */
  line: number;
  /** As in the file */
  rawName: string;
  name: string;
  location: string;
  phone: string;
  email: string;
  notes: string;
  /** Before this POS; null = not given */
  prior: { orders: number; spent: number } | null;
  status: "new" | "update" | "maybe" | "problem";
  problem?: string;
  /** "update": the customer it updates */
  matchId?: string;
  /** "update" / "maybe": who it matched, for the preview ("Ana Cruz, archived") */
  matchName?: string;
};

export type CustomerImportPreview = { ok: true; rows: CustomerImportRow[] } | { ok: false; error: string };

type Existing = Pick<Customer, "id" | "name" | "phone" | "location" | "archived">;

/** The preview for a file, against the customers already here (archived included) */
export function previewCustomerImport(text: string, existing: readonly Existing[]): CustomerImportPreview {
  const cells = parseCsv(text);
  if (cells.length === 0) return { ok: false, error: "The file is empty. Pick the CSV with your customers." };
  const header = cells[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, " "));
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
  const i = {
    name: col("customer", "customer name", "name"),
    phone: col("phone number", "phone", "mobile"),
    email: col("email address", "email"),
    note: col("note", "notes"),
    orders: col("transactions", "orders"),
    spent: col("total amount purchase", "total amount purchased", "total spent"),
  };
  if (i.name < 0) {
    return { ok: false, error: "The first line must name the columns, with at least Customer (like utak's customer export)." };
  }
  const body = cells.slice(1);
  if (body.length === 0) return { ok: false, error: "The file has column names but no customers under them." };
  if (body.length > CUSTOMER_IMPORT_MAX_ROWS) {
    return { ok: false, error: `The file has ${body.length} rows. Upload at most ${CUSTOMER_IMPORT_MAX_ROWS} at a time.` };
  }

  const byPhone = new Map<string, Existing>();
  const byName = new Map<string, Existing>();
  for (const c of existing) {
    const k = phoneKey(c.phone);
    if (k) byPhone.set(k, c);
    else byName.set(nameKey(c.name, c.location), c);
  }
  const label = (c: Existing) => (c.archived ? `${c.name}, archived` : c.name);
  const seenPhone = new Map<string, number>();

  const rows = body.map((r, n): CustomerImportRow => {
    const cell = (k: number) => (k >= 0 ? cleanCell(r[k] ?? "") : "");
    const rawName = cell(i.name);
    const { name, location } = splitNameLocation(rawName);
    const base = {
      line: n + 2,
      rawName,
      name,
      location,
      phone: cell(i.phone).replace(/\s+/g, " "),
      email: cell(i.email).toLowerCase(),
      notes: cell(i.note).replace(/\s+/g, " "),
      prior: null,
    };
    const problem = (why: string): CustomerImportRow => ({ ...base, status: "problem", problem: why });

    const checked = checkCustomer({ name, phone: base.phone, location, email: base.email, notes: base.notes });
    if (!checked.ok) return problem(checked.error);
    const ordersText = cell(i.orders);
    const spentText = money(cell(i.spent));
    let prior: CustomerImportRow["prior"] = null;
    if (ordersText !== "" || spentText !== "") {
      const p = checkPrior(ordersText, spentText);
      if (!p.ok) return problem(p.error);
      prior = { orders: p.orders, spent: p.spent };
    }
    const row = { ...base, ...checked.fields, prior };

    const k = phoneKey(row.phone);
    if (k) {
      const first = seenPhone.get(k);
      if (first !== undefined) return { ...row, status: "problem", problem: `Same phone as line ${first}; only the first one is used.` };
      seenPhone.set(k, row.line);
      const match = byPhone.get(k);
      if (match) return { ...row, status: "update", matchId: match.id, matchName: label(match) };
      return { ...row, status: "new" };
    }
    const same = byName.get(nameKey(row.name, row.location)) ?? (row.location ? byName.get(nameKey(rawName, "")) : undefined);
    if (same) return { ...row, status: "maybe", matchName: label(same) };
    return { ...row, status: "new" };
  });
  return { ok: true, rows };
}

export const customerTickedByDefault = (row: CustomerImportRow) => row.status === "new" || row.status === "update";
export const customerCanTick = (row: CustomerImportRow) => row.status !== "problem";

/** What is sent to the server for each ticked row (it checks and matches again) */
export type CustomerImportSend = {
  name: string;
  phone: string;
  location: string;
  email: string;
  notes: string;
  orders: number | null;
  spent: number | null;
};

export const toSend = (row: CustomerImportRow): CustomerImportSend => ({
  name: row.name,
  phone: row.phone,
  location: row.location,
  email: row.email,
  notes: row.notes,
  orders: row.prior?.orders ?? null,
  spent: row.prior?.spent ?? null,
});
