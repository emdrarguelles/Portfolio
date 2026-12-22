// data/company.json (server only): the business details (see lib/company.ts)
// and their change history. Payslips and Documents read readCompany():
// missing or incomplete details = null (the payslip says so). Settings →
// Business Details reads readBusinessDetails() and saves with
// saveBusinessDetails(), inside the write queue.
import {
  businessChanges,
  checkBusinessDetails,
  detailsFromFile,
  readCompanyFields,
  type BusinessDetails,
  type Company,
} from "@/lib/company";
import type { StaffRef } from "@/lib/staff-rules";
import { readBrand } from "./demo-shop";
import { dataFile, readJson, runExclusive, writeJson } from "./store";

export const COMPANY_FILE = dataFile("company.json");

export type BusinessEdit = { at: string; by: StaffRef; changes: string[] };

type CompanyFile = BusinessDetails & { history: BusinessEdit[] };

const readFile = () => readJson<unknown>(COMPANY_FILE, null);

const historyOf = (raw: unknown): BusinessEdit[] => {
  const h = (raw as { history?: unknown } | null)?.history;
  return Array.isArray(h) ? (h as BusinessEdit[]) : [];
};

/** The payslip / Documents header with the logo, or null when something is missing */
export async function readCompany(): Promise<Company | null> {
  const company = readCompanyFields(await readFile());
  return company && { ...company, logo: (await readBrand()).logo };
}

/** For the Business Details form: what's saved (missing parts empty) and the history, oldest first */
export async function readBusinessDetails(): Promise<{ details: BusinessDetails; history: BusinessEdit[] }> {
  const raw = await readFile();
  return { details: detailsFromFile(raw), history: historyOf(raw) };
}

export type BusinessSaveResult = { ok: true; message: string } | { ok: false; error: string };

export function saveBusinessDetails(raw: unknown, by: StaffRef, now: Date = new Date()): Promise<BusinessSaveResult> {
  return runExclusive<BusinessSaveResult>(async () => {
    const checked = checkBusinessDetails(raw);
    if (!checked.ok) return checked;
    const file = await readFile();
    const changes = businessChanges(file === null ? null : detailsFromFile(file), checked.details);
    if (changes.length === 0) return { ok: false, error: "Nothing was changed." };
    // Anything else already in the file is kept as it was
    const saved: CompanyFile = {
      ...(typeof file === "object" && file !== null ? file : {}),
      ...checked.details,
      history: [...historyOf(file), { at: now.toISOString(), by, changes }],
    };
    await writeJson(COMPANY_FILE, saved);
    return { ok: true, message: "Business details saved." };
  });
}
