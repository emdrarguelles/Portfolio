// Reports → Other expenses (server only): data/other-expenses.json. Rules
// in lib/other-expenses.ts. Every change runs in the write queue
// (runExclusive) and checks again here; the actions check it's a Super Admin.
import { randomBytes } from "node:crypto";
import { getShopToday } from "@/lib/date";
import { IMPORT_MAX_ROWS, parseTag } from "@/lib/expense-import";
import { mergeSectionOrder, nextPosition, orderExpenses } from "@/lib/expense-order";
import {
  checkOtherExpense,
  checkSheetRow,
  DEFAULT_SECTIONS,
  newSectionId,
  removeReasonProblem,
  removeSectionProblem,
  sectionNameProblem,
  sectionOf,
  tidyFileName,
  type ExpenseSection,
  type SheetFields,
  type OtherExpense,
  type OtherExpenseInput,
  type OtherImport,
} from "@/lib/other-expenses";
import type { StaffRef } from "@/lib/staff-rules";
import { readBranches } from "./branches";
import { dataFile, readJson, runExclusive, writeJson } from "./store";

const FILE = dataFile("other-expenses.json");

type OtherFile = { expenses: OtherExpense[]; imports?: OtherImport[]; sections?: ExpenseSection[] };

export type OtherResult = { ok: true; expense: OtherExpense } | { ok: false; error: string };

export async function readOtherExpenses(): Promise<OtherExpense[]> {
  return (await readJson<OtherFile>(FILE, { expenses: [] })).expenses;
}

async function branchIds(): Promise<number[]> {
  return (await readBranches()).map((b) => b.id);
}

export function addOtherExpense(input: OtherExpenseInput, by: StaffRef, now: Date = new Date()): Promise<OtherResult> {
  return runExclusive(async () => {
    const checked = checkOtherExpense(input, getShopToday(now), await branchIds());
    if (!checked.ok) return checked;
    const file = await readJson<OtherFile>(FILE, { expenses: [] });
    const expense: OtherExpense = {
      id: randomBytes(6).toString("hex"),
      ...checked.value,
      added: { at: now.toISOString(), by },
      edited: null,
      removed: null,
      // At the end of its section (Other) in your order (decision 0042)
      position: nextPosition(file.expenses),
    };
    await writeJson(FILE, { ...file, expenses: [...file.expenses, expense] });
    return { ok: true, expense };
  });
}

export function editOtherExpense(id: unknown, input: OtherExpenseInput, by: StaffRef, now: Date = new Date()): Promise<OtherResult> {
  return runExclusive(async () => {
    const file = await readJson<OtherFile>(FILE, { expenses: [] });
    const old = file.expenses.find((e) => e.id === id);
    if (!old || old.removed) return { ok: false, error: "That expense was not found. Reload the page." };
    const checked = checkOtherExpense(input, getShopToday(now), await branchIds());
    if (!checked.ok) return checked;
    const expense: OtherExpense = { ...old, ...checked.value, edited: { at: now.toISOString(), by } };
    await writeJson(FILE, { ...file, expenses: file.expenses.map((e) => (e.id === old.id ? expense : e)) });
    return { ok: true, expense };
  });
}

export function removeOtherExpense(id: unknown, reason: unknown, by: StaffRef, now: Date = new Date()): Promise<OtherResult> {
  return runExclusive(async () => {
    const problem = removeReasonProblem(reason);
    if (problem) return { ok: false, error: problem };
    const file = await readJson<OtherFile>(FILE, { expenses: [] });
    const old = file.expenses.find((e) => e.id === id);
    if (!old || old.removed) return { ok: false, error: "That expense was not found. Reload the page." };
    const tidy = String(reason).trim().replace(/\s+/g, " ");
    const expense: OtherExpense = { ...old, removed: { at: now.toISOString(), by, reason: tidy } };
    await writeJson(FILE, { ...file, expenses: file.expenses.map((e) => (e.id === old.id ? expense : e)) });
    return { ok: true, expense };
  });
}

export async function readOtherImports(): Promise<OtherImport[]> {
  return (await readJson<OtherFile>(FILE, { expenses: [] })).imports ?? [];
}

export type ImportResult = { ok: true; upload: OtherImport } | { ok: false; error: string };

/**
 * Reports → Upload file: saves the ticked rows as other expenses for one
 * branch (or Whole business), as one upload. Every row is checked again;
 * any bad row and nothing is saved.
 */
export function importOtherExpenses(
  rawFileName: unknown,
  branch: unknown,
  rows: unknown,
  by: StaffRef,
  now: Date = new Date(),
  /** The section for every row (decision 0041); missing = Other */
  rawSection?: unknown,
): Promise<ImportResult> {
  return runExclusive(async () => {
    const sections = sectionsIn(await readJson<OtherFile>(FILE, { expenses: [] }));
    const sectionId = rawSection === undefined || rawSection === "" ? undefined : String(rawSection);
    if (sectionId !== undefined && !sections.some((x) => x.id === sectionId)) {
      return { ok: false, error: "Pick a section for the file. Reload the page if the list changed." };
    }
    if (!Array.isArray(rows) || rows.length === 0) return { ok: false, error: "Tick at least one row to add." };
    if (rows.length > IMPORT_MAX_ROWS) return { ok: false, error: `Upload at most ${IMPORT_MAX_ROWS} rows at a time.` };
    const ids = await branchIds();
    const today = getShopToday(now);
    const at = now.toISOString();
    const importId = randomBytes(6).toString("hex");
    const fresh: OtherExpense[] = [];
    for (const [i, raw] of rows.entries()) {
      const r = (raw ?? {}) as Record<string, unknown>;
      const checked = checkOtherExpense({ date: r.date, branch, name: r.name, amount: r.amount }, today, ids);
      if (!checked.ok) return { ok: false, error: `Row ${i + 1}: ${checked.error} Nothing was added.` };
      const tag = parseTag(typeof r.tag === "string" ? r.tag : undefined);
      fresh.push({
        id: randomBytes(6).toString("hex"),
        ...checked.value,
        added: { at, by },
        edited: null,
        removed: null,
        ...(tag ? { tag } : {}),
        importId,
        ...(sectionId ? { sectionId } : {}),
      });
    }
    const file = await readJson<OtherFile>(FILE, { expenses: [] });
    // At the end of their section, in date order among themselves (decision 0042)
    const first = nextPosition(file.expenses);
    [...fresh]
      .sort((a, b) => a.date.localeCompare(b.date))
      .forEach((e, i) => {
        e.position = first + i;
      });
    const upload: OtherImport = {
      id: importId,
      fileName: tidyFileName(rawFileName),
      branchId: fresh[0].branchId,
      count: fresh.length,
      added: { at, by },
      removed: null,
    };
    await writeJson(FILE, { ...file, expenses: [...file.expenses, ...fresh], imports: [...(file.imports ?? []), upload] });
    return { ok: true, upload };
  });
}

/** "Remove this upload": marks the upload and all its expenses still counted as removed. */
export function removeOtherImport(id: unknown, reason: unknown, by: StaffRef, now: Date = new Date()): Promise<ImportResult & { removedCount?: number }> {
  return runExclusive(async () => {
    const problem = removeReasonProblem(reason);
    if (problem) return { ok: false, error: problem };
    const file = await readJson<OtherFile>(FILE, { expenses: [] });
    const upload = (file.imports ?? []).find((u) => u.id === id);
    if (!upload || upload.removed) return { ok: false, error: "That upload was not found. Reload the page." };
    const stamp = { at: now.toISOString(), by, reason: String(reason).trim().replace(/\s+/g, " ") };
    let removedCount = 0;
    const expenses = file.expenses.map((e) => {
      if (e.importId !== upload.id || e.removed) return e;
      removedCount += 1;
      return { ...e, removed: stamp };
    });
    const done: OtherImport = { ...upload, removed: stamp };
    await writeJson(FILE, { expenses, imports: (file.imports ?? []).map((u) => (u.id === upload.id ? done : u)) });
    return { ok: true, upload: done, removedCount };
  });
}

// ---------- Sections and the Expenses sheet (decision 0041) ----------

const sectionsIn = (file: OtherFile): ExpenseSection[] => file.sections ?? DEFAULT_SECTIONS;

export async function readSections(): Promise<ExpenseSection[]> {
  return sectionsIn(await readJson<OtherFile>(FILE, { expenses: [] }));
}

export type SectionResult = { ok: true; section: ExpenseSection } | { ok: false; error: string };

export function addSection(rawName: unknown): Promise<SectionResult> {
  return runExclusive(async () => {
    const file = await readJson<OtherFile>(FILE, { expenses: [] });
    const sections = sectionsIn(file);
    const problem = sectionNameProblem(rawName, sections);
    if (problem) return { ok: false, error: problem };
    const name = String(rawName).trim().replace(/\s+/g, " ");
    const section = { id: newSectionId(name, sections), name };
    await writeJson(FILE, { ...file, sections: [...sections, section] });
    return { ok: true, section };
  });
}

export function renameSection(id: unknown, rawName: unknown): Promise<SectionResult> {
  return runExclusive(async () => {
    const file = await readJson<OtherFile>(FILE, { expenses: [] });
    const sections = sectionsIn(file);
    const old = sections.find((x) => x.id === id);
    if (!old) return { ok: false, error: "That section was not found. Reload the page." };
    const problem = sectionNameProblem(rawName, sections, old.id);
    if (problem) return { ok: false, error: problem };
    const section = { ...old, name: String(rawName).trim().replace(/\s+/g, " ") };
    await writeJson(FILE, { ...file, sections: sections.map((x) => (x.id === old.id ? section : x)) });
    return { ok: true, section };
  });
}

export function removeSection(id: unknown): Promise<SectionResult> {
  return runExclusive(async () => {
    const file = await readJson<OtherFile>(FILE, { expenses: [] });
    const sections = sectionsIn(file);
    const old = sections.find((x) => x.id === id);
    if (!old) return { ok: false, error: "That section was not found. Reload the page." };
    const inUse = file.expenses.filter((e) => !e.removed && sectionOf(e) === old.id).length;
    const problem = removeSectionProblem(old.id, inUse);
    if (problem) return { ok: false, error: problem };
    await writeJson(FILE, { ...file, sections: sections.filter((x) => x.id !== old.id) });
    return { ok: true, section: old };
  });
}

/** One change from the sheet: an existing expense (id) or a new row (id null). `key`: the row's key on the page. */
export type SheetChange = { key: string; id: string | null; fields: Partial<SheetFields> };

/** Your order on the sheet (decision 0042): each section shown, its row keys (ids, or new rows' keys) top to bottom */
export type SheetOrder = { section: string; keys: string[] }[];

export type SheetSaveResult =
  | { ok: true; added: number; changed: number; reordered: number }
  | { ok: false; error: string; rowErrors?: Record<string, string> };

/**
 * Reports → Expenses: Save Changes. All or nothing: every row is checked;
 * if any has a problem, nothing is saved and each problem row gets its
 * message. Edits keep who added it and set "edited".
 *
 * `order` (decision 0042): the sections whose order changed on the
 * sheet, as shown. Each gets positions 1, 2, 3…; rows not shown (other
 * dates or branches) keep their places (mergeSectionOrder). New rows and
 * rows moved to another section that aren't in `order` go at the end.
 */
export function saveExpenseSheet(
  rawChanges: unknown,
  by: StaffRef,
  now: Date = new Date(),
  rawOrder: unknown = [],
): Promise<SheetSaveResult> {
  return runExclusive(async () => {
    const changesIn = Array.isArray(rawChanges) ? rawChanges : [];
    const orderIn = Array.isArray(rawOrder) ? rawOrder : [];
    if (changesIn.length === 0 && orderIn.length === 0) return { ok: false, error: "There are no changes to save." };
    if (changesIn.length > IMPORT_MAX_ROWS) return { ok: false, error: `Save at most ${IMPORT_MAX_ROWS} rows at a time.` };
    const file = await readJson<OtherFile>(FILE, { expenses: [] });
    const sections = sectionsIn(file);
    const sectionIds = sections.map((x) => x.id);
    const ids = await branchIds();
    const today = getShopToday(now);
    const at = now.toISOString();
    const rowErrors: Record<string, string> = {};
    const edits = new Map<string, OtherExpense>();
    const fresh: OtherExpense[] = [];
    /** A new row's key on the page → its new id */
    const freshId = new Map<string, string>();
    for (const raw of changesIn) {
      const c = (raw ?? {}) as Partial<SheetChange>;
      const key = String(c.key ?? "");
      const checked = checkSheetRow(c.fields ?? {}, today, ids, sectionIds);
      if (!checked.ok) {
        rowErrors[key] = checked.error;
        continue;
      }
      const { tag, ...v } = checked.value;
      if (c.id === null || c.id === undefined) {
        const id = randomBytes(6).toString("hex");
        freshId.set(key, id);
        fresh.push({ id, ...v, ...(tag ? { tag } : {}), added: { at, by }, edited: null, removed: null });
      } else {
        const old = file.expenses.find((e) => e.id === c.id);
        if (!old || old.removed) {
          rowErrors[key] = "This expense was removed or changed meanwhile. Reload the page.";
          continue;
        }
        const { tag: _oldTag, ...rest } = old;
        edits.set(old.id, { ...rest, ...v, ...(tag ? { tag } : {}), edited: { at, by } });
      }
    }
    const problems = Object.keys(rowErrors).length;
    if (problems > 0) {
      return {
        ok: false,
        error: `${problems} row${problems === 1 ? " has a problem" : "s have problems"}. Fix ${problems === 1 ? "it" : "them"} and save again; nothing was saved.`,
        rowErrors,
      };
    }

    // The list after the edits, then the order
    let list = [...file.expenses.map((e) => edits.get(e.id) ?? e), ...fresh];
    const before = new Map(file.expenses.map((e) => [e.id, e]));
    const byId = new Map(list.map((e) => [e.id, e]));
    /** Rows that just arrived in their section: new, or moved from another one */
    const arrived = (e: OtherExpense) => {
      const old = before.get(e.id);
      return !old || sectionOf(old) !== sectionOf(e);
    };
    const placed = new Map<string, number>();
    for (const raw of orderIn) {
      const g = (raw ?? {}) as Partial<SheetOrder[number]>;
      const section = String(g.section ?? "");
      if (!sectionIds.includes(section) || !Array.isArray(g.keys)) {
        return { ok: false, error: "The order couldn't be saved. Reload the page and move the rows again." };
      }
      const shownOrder = g.keys
        .map((k) => freshId.get(String(k)) ?? String(k))
        .filter((id) => {
          const e = byId.get(id);
          return e !== undefined && !e.removed && sectionOf(e) === section;
        });
      const full = orderExpenses(
        list.filter((e) => !e.removed && sectionOf(e) === section && !arrived(e)),
        sections,
      ).map((e) => e.id);
      const merged = mergeSectionOrder(full, shownOrder);
      merged.forEach((id, i) => placed.set(id, i + 1));
    }
    // Every row placed by the order gets its spot; the rest that just arrived go at the end
    list = list.map((e) => (placed.has(e.id) ? { ...e, position: placed.get(e.id)! } : e));
    let next = nextPosition(list);
    list = list.map((e) => (!placed.has(e.id) && !e.removed && arrived(e) ? { ...e, position: next++ } : e));

    await writeJson(FILE, { ...file, expenses: list });
    return { ok: true, added: fresh.length, changed: edits.size, reordered: orderIn.length };
  });
}
