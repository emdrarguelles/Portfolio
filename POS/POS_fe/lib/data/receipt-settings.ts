// data/receipts.json (server only): Settings → Receipts (owner name, tax
// type, notice, receipt message) and their change history. Rules:
// lib/receipt-settings.ts. Before the first save, reads give the default
// (no owner or tax line, the BIR notice from the shop's slips, "Thank
// you!"). readReceiptHeader() adds the business name and address from
// Business Details and each branch's own address (Settings → Branches), for the Register and Transactions (receipts and claim
// slips).
import {
  checkReceiptSettings,
  receiptChanges,
  receiptHeader,
  settingsFromFile,
  type ReceiptHeader,
  type ReceiptSettings,
} from "@/lib/receipt-settings";
import type { StaffRef } from "@/lib/staff-rules";
import { readBranches } from "./branches";
import { readBusinessDetails } from "./company";
import { readBrand } from "./demo-shop";
import { dataFile, readJson, runExclusive, writeJson } from "./store";

export const RECEIPTS_FILE = dataFile("receipts.json");

export type ReceiptEdit = { at: string; by: StaffRef; changes: string[] };

const readFile = () => readJson<unknown>(RECEIPTS_FILE, null);

const historyOf = (raw: unknown): ReceiptEdit[] => {
  const h = (raw as { history?: unknown } | null)?.history;
  return Array.isArray(h) ? (h as ReceiptEdit[]) : [];
};

/** The settings (default before the first save) and the history, oldest first */
export async function readReceiptSettings(): Promise<{ settings: ReceiptSettings; history: ReceiptEdit[] }> {
  const raw = await readFile();
  return { settings: settingsFromFile(raw), history: historyOf(raw) };
}

/** What every receipt and claim slip shows in its header and at the bottom */
export async function readReceiptHeader(): Promise<ReceiptHeader> {
  const [{ settings }, { details }, branches, brand] = await Promise.all([
    readReceiptSettings(),
    readBusinessDetails(),
    readBranches(),
    readBrand(),
  ]);
  return receiptHeader(details, settings, branches, brand.receiptLogo);
}

export type ReceiptSaveResult = { ok: true; message: string } | { ok: false; error: string };

export function saveReceiptSettings(raw: unknown, by: StaffRef, now: Date = new Date()): Promise<ReceiptSaveResult> {
  return runExclusive<ReceiptSaveResult>(async () => {
    const checked = checkReceiptSettings(raw);
    if (!checked.ok) return checked;
    const file = await readFile();
    const changes = receiptChanges(settingsFromFile(file), checked.settings);
    if (changes.length === 0) return { ok: false, error: "Nothing was changed." };
    await writeJson(RECEIPTS_FILE, {
      ...checked.settings,
      history: [...historyOf(file), { at: now.toISOString(), by, changes }],
    });
    return { ok: true, message: "Receipt details saved." };
  });
}
