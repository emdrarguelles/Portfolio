// Business details (shared rules, no file access): what payslips and
// Documents print in their header (name, TIN, address lines) and over
// "(Signature over Printed Name)" (the two signatories), plus contact
// details (email, phone, contact person) saved for later use. Kept in
// data/company.json (git-ignored: it holds a tax ID and people's names),
// edited on Settings → Business Details. Store: lib/data/company.ts.
import { phoneProblem } from "./cart";
import { EMAIL_SHAPE } from "./customers";

export type Company = {
  name: string;
  tin: string;
  /** Printed one per line under the TIN */
  address: string[];
  /** Two names, printed over "(Signature over Printed Name)" */
  signatories: string[];
  /** On payslips: set when read (lib/brand.ts), never saved */
  logo?: string;
};

/** Everything the Business Details page edits ("" = not filled in) */
export type BusinessDetails = Company & {
  /** The name the shop trades under (logo, signs), e.g. The Laundry Butler; "" = trades under the registered name. Receipts only. */
  tradingName: string;
  email: string;
  phone: string;
  contactPerson: string;
};

const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

/** The file's content if it has every payslip part, else null (the payslip says what's missing). */
export function readCompanyFields(raw: unknown): Company | null {
  const c = raw as Partial<Company> | null;
  if (!c || !isText(c.name) || !isText(c.tin)) return null;
  if (!Array.isArray(c.address) || !c.address.every(isText)) return null;
  if (!Array.isArray(c.signatories) || !c.signatories.every(isText)) return null;
  return { name: c.name, tin: c.tin, address: c.address, signatories: c.signatories };
}

const str = (v: unknown) => (typeof v === "string" ? v : "");
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** Whatever the file holds, as form values (missing parts empty), for filling in the form. */
export function detailsFromFile(raw: unknown): BusinessDetails {
  const c = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const signatories = strings(c.signatories);
  return {
    name: str(c.name),
    tradingName: str(c.tradingName),
    tin: str(c.tin),
    address: strings(c.address),
    signatories: [signatories[0] ?? "", signatories[1] ?? ""],
    email: str(c.email),
    phone: str(c.phone),
    contactPerson: str(c.contactPerson),
  };
}

// ---------- Checking the form ----------

export const BUSINESS_MAX = {
  name: 80,
  tradingName: 80,
  tin: 20,
  addressLine: 80,
  signatory: 60,
  email: 100,
  phone: 20,
  contactPerson: 60,
} as const;
export const ADDRESS_LINES_MAX = 4;

const tidy = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");

/** TIN digits: 9 (no branch code), 12 (3-digit branch code) or 14 (5-digit branch code, e.g. 00000) */
const TIN_LENGTHS = [9, 12, 14];

/** "123 456 789 00000" → "123-456-789-00000"; anything else unchanged. */
export function tidyTin(tin: string): string {
  const digits = tin.replace(/\D/g, "");
  if (!/^[0-9\-\s]+$/.test(tin) || !TIN_LENGTHS.includes(digits.length)) return tin;
  return [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6, 9), digits.slice(9)]
    .filter((p) => p !== "")
    .join("-");
}

/** The address box (one line per printed line) → lines, blanks dropped */
export const addressLines = (text: unknown) =>
  (typeof text === "string" ? text.split(/\r?\n/) : []).map(tidy).filter((l) => l !== "");

type Checked = { ok: true; details: BusinessDetails } | { ok: false; error: string };

/**
 * Checks the Business Details form. `raw` = { name (registered), tradingName, tin, address (the
 * box's text), signatory1, signatory2, email, phone, contactPerson }.
 */
export function checkBusinessDetails(raw: unknown): Checked {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const max = BUSINESS_MAX;

  const tradingName = tidy(r.tradingName);
  if (tradingName.length > max.tradingName) {
    return { ok: false, error: `Keep the trading name under ${max.tradingName} characters.` };
  }

  const name = tidy(r.name);
  if (name.length < 2)
    return { ok: false, error: "Type the registered business name (as registered with BIR / DTI / SEC)." };
  if (name.length > max.name)
    return { ok: false, error: `Keep the registered business name under ${max.name} characters.` };

  const tinTyped = tidy(r.tin);
  const tinDigits = tinTyped.replace(/\D/g, "").length;
  if (!tinTyped) return { ok: false, error: "Type the TIN, like 123-456-789-000." };
  if (!/^[0-9\-\s]+$/.test(tinTyped) || !TIN_LENGTHS.includes(tinDigits)) {
    return {
      ok: false,
      error: "Type the TIN as 9 digits plus the branch code, like 123-456-789-000 or 123-456-789-00000.",
    };
  }
  const tin = tidyTin(tinTyped);

  const address = addressLines(r.address);
  if (address.length === 0) return { ok: false, error: "Type the address (one line per printed line)." };
  if (address.length > ADDRESS_LINES_MAX) {
    return { ok: false, error: `Keep the address to ${ADDRESS_LINES_MAX} lines or fewer.` };
  }
  const longLine = address.findIndex((l) => l.length > max.addressLine);
  if (longLine !== -1)
    return { ok: false, error: `Address line ${longLine + 1}: keep it under ${max.addressLine} characters.` };

  const signatories = [tidy(r.signatory1), tidy(r.signatory2)];
  for (const [i, s] of signatories.entries()) {
    if (s.length < 2) return { ok: false, error: `Type signatory ${i + 1}'s name (printed on payslips).` };
    if (s.length > max.signatory)
      return { ok: false, error: `Signatory ${i + 1}: keep the name under ${max.signatory} characters.` };
  }

  const email = tidy(r.email).toLowerCase();
  if (email && (email.length > max.email || !EMAIL_SHAPE.test(email))) {
    return { ok: false, error: "Type a valid email, like name@example.com, or leave it empty." };
  }

  const phone = tidy(r.phone);
  const badPhone =
    phone.length > max.phone
      ? "Enter a valid phone number, like 0917 123 4567, or leave it empty."
      : phoneProblem(phone);
  if (badPhone) return { ok: false, error: badPhone };

  const contactPerson = tidy(r.contactPerson);
  if (contactPerson.length > max.contactPerson) {
    return { ok: false, error: `Keep the contact person under ${max.contactPerson} characters.` };
  }

  return { ok: true, details: { name, tradingName, tin, address, signatories, email, phone, contactPerson } };
}

// ---------- History lines ----------

const shown = (v: string) => (v === "" ? "(empty)" : v);

/** What changed, in words, for the Business Details history. `before` null = first save. */
export function businessChanges(before: BusinessDetails | null, after: BusinessDetails): string[] {
  const b = before ?? detailsFromFile(null);
  const out: string[] = [];
  const one = (label: string, from: string, to: string) => {
    if (from !== to) out.push(`${label}: ${shown(from)} → ${shown(to)}`);
  };
  one("Trading name", b.tradingName, after.tradingName);
  one("Registered business name", b.name, after.name);
  one("TIN", b.tin, after.tin);
  one("Address", b.address.join(" / "), after.address.join(" / "));
  one("Signatory 1", b.signatories[0] ?? "", after.signatories[0]);
  one("Signatory 2", b.signatories[1] ?? "", after.signatories[1]);
  one("Email", b.email, after.email);
  one("Phone", b.phone, after.phone);
  one("Contact person", b.contactPerson, after.contactPerson);
  return out;
}
