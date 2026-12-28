// Reports → Other expenses → Upload file (2026-12-13, decision 0040).
// Reads a CSV of expenses (utak's expense tracker: Date "Nov 01, 2026",
// Time, Name, Amount, Tag Cash / Non-Cash; or a sheet with at least Date,
// Name, Amount) and works out the preview. Plain rules (no files): the
// browser shows the preview, the server checks every row again.
//
// Each row's status:
// - "add": ticked, will be added
// - "deposit": "deposit" in the name (same rule as the P&L): unticked, may be ticked
// - "duplicate": same date, name, amount and branch as one already saved: unticked, may be ticked
// - "problem": can't be added (reason given), can't be ticked
import { isDeposit } from "./pl";
import { checkOtherExpense } from "./other-expenses";

export const IMPORT_MAX_ROWS = 2000;
export const IMPORT_MAX_BYTES = 1_000_000;

export type ImportTag = "Cash" | "Non-Cash";

export type ImportRow = {
  /** Line in the file (the header is line 1) */
  line: number;
  /** "YYYY-MM-DD", or "" when it couldn't be read */
  date: string;
  name: string;
  amount: number;
  /** As typed in the file, for the preview */
  rawDate: string;
  rawAmount: string;
  tag: ImportTag | null;
  status: "add" | "deposit" | "duplicate" | "problem";
  /** Why it can't be added (status "problem") */
  problem?: string;
};

export type ImportPreview = { ok: true; rows: ImportRow[] } | { ok: false; error: string };

/** CSV text → rows of cells. Handles "quoted, cells", doubled "" quotes, CRLF and a BOM. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** "Nov 01, 2026" / "November 1, 2026" / "2026-11-01" → "2026-11-01"; "" if not a real date */
export function parseImportDate(raw: string): string {
  const t = raw.trim();
  let y: number, m: number, d: number;
  const iso = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const named = t.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})$/);
  if (iso) [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else if (named) {
    const mi = MONTHS.indexOf(named[1].slice(0, 3).toLowerCase());
    if (mi < 0) return "";
    [y, m, d] = [Number(named[3]), mi + 1, Number(named[2])];
  } else return "";
  const date = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const check = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(check.getTime()) && check.toISOString().slice(0, 10) === date ? date : "";
}

/** "Cash", "non-cash", "NonCash" → the tag; anything else → null */
export function parseTag(raw: string | undefined): ImportTag | null {
  const t = (raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]/g, "");
  if (t === "cash") return "Cash";
  if (t === "noncash") return "Non-Cash";
  return null;
}

/** Key for "already added": date, name (any case / spaces), amount, branch */
export function duplicateKey(date: string, name: string, amount: number, branchId: number | null): string {
  return `${date}|${name.trim().replace(/\s+/g, " ").toLowerCase()}|${amount.toFixed(2)}|${branchId ?? "whole"}`;
}

/**
 * The preview for a file. `branch`: the branch box's value (an id or
 * "whole"); `existing`: duplicateKey()s of expenses already saved.
 */
export function previewImport(
  text: string,
  opts: { today: string; branch: string; branchIds: readonly number[]; existing: ReadonlySet<string> },
): ImportPreview {
  const cells = parseCsv(text);
  if (cells.length === 0) return { ok: false, error: "The file is empty. Pick the CSV with your expenses." };
  const header = cells[0].map((h) => h.trim().toLowerCase());
  const col = (name: string) => header.indexOf(name);
  const [iDate, iName, iAmount, iTag] = [col("date"), col("name"), col("amount"), col("tag")];
  if (iDate < 0 || iName < 0 || iAmount < 0) {
    return {
      ok: false,
      error: "The first line must name the columns, with at least Date, Name and Amount (like utak's expense tracker).",
    };
  }
  const body = cells.slice(1);
  if (body.length === 0) return { ok: false, error: "The file has column names but no expenses under them." };
  if (body.length > IMPORT_MAX_ROWS) {
    return {
      ok: false,
      error: `The file has ${body.length} rows. Upload at most ${IMPORT_MAX_ROWS} at a time (split it by month).`,
    };
  }

  const rows = body.map((r, i): ImportRow => {
    const rawDate = (r[iDate] ?? "").trim();
    const rawAmount = (r[iAmount] ?? "").trim();
    const name = (r[iName] ?? "").trim().replace(/\s+/g, " ");
    const date = parseImportDate(rawDate);
    const base = { line: i + 2, date, name, rawDate, rawAmount, tag: iTag >= 0 ? parseTag(r[iTag]) : null };
    if (!date)
      return {
        ...base,
        amount: 0,
        status: "problem",
        problem: `"${rawDate || "(blank)"}" isn't a date like Nov 01, 2026.`,
      };
    const checked = checkOtherExpense(
      { date, branch: opts.branch, name, amount: rawAmount },
      opts.today,
      opts.branchIds,
    );
    if (!checked.ok) return { ...base, amount: 0, status: "problem", problem: checked.error };
    const { amount, branchId } = checked.value;
    const key = duplicateKey(date, name, amount, branchId);
    const status = isDeposit(name) ? "deposit" : opts.existing.has(key) ? "duplicate" : "add";
    return { ...base, amount, status };
  });
  return { ok: true, rows };
}

/** Rows ticked by default */
export const tickedByDefault = (row: ImportRow) => row.status === "add";
/** Rows that can be ticked at all */
export const canTick = (row: ImportRow) => row.status !== "problem";
