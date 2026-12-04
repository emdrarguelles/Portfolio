// data/cutoffs.json (server only): the payroll cut-off setting (Payroll →
// Cut-off → Edit Cut-off) and its change history. Rules:
// lib/cutoff-settings.ts. Before the first save, reads give the shop's own
// cut-off (11 and 26, paid on the 30th and the 15th).
import { getShopToday } from "@/lib/date";
import {
  checkCutoffDraft,
  cutoffChanges,
  earliestStart,
  historyFromFile,
  lastClosedEnd,
  movedExtrasProblem,
  rulesAfter,
  rulesFromFile,
  startProblem,
  type CutoffEdit,
  type CutoffFile,
  type CutoffRule,
} from "@/lib/cutoff-settings";
import type { StaffRef } from "@/lib/staff-rules";
import { readPayroll } from "./payroll-file";
import { dataFile, readJson, runExclusive, writeJson } from "./store";

export const CUTOFFS_FILE = dataFile("cutoffs.json");

const readFile = () => readJson<unknown>(CUTOFFS_FILE, null);

/** The rules over time, sorted (the default before the first save) */
export async function readCutoffRules(): Promise<CutoffRule[]> {
  return rulesFromFile(await readFile());
}

/** For the Edit Cut-off panel: rules, history (oldest first) and the earliest start date */
export async function readCutoffSettings(now: Date = new Date()): Promise<{
  rules: CutoffRule[];
  history: CutoffEdit[];
  earliest: string;
}> {
  const [raw, payroll] = await Promise.all([readFile(), readPayroll()]);
  const rules = rulesFromFile(raw);
  return {
    rules,
    history: historyFromFile(raw),
    earliest: earliestStart(lastClosedEnd(payroll.closures), getShopToday(now), rules),
  };
}

export type CutoffSaveResult = { ok: true; message: string } | { ok: false; error: string };

/** Save a new cut-off pattern from a start date (any change from that date on is replaced). */
export function saveCutoffSetting(raw: unknown, by: StaffRef, now: Date = new Date()): Promise<CutoffSaveResult> {
  return runExclusive<CutoffSaveResult>(async () => {
    const checked = checkCutoffDraft(raw);
    if (!checked.ok) return checked;
    const draft = checked.draft;
    const [file, payroll] = await Promise.all([readFile(), readPayroll()]);
    const rules = rulesFromFile(file);
    const today = getShopToday(now);
    const problem = startProblem(draft, earliestStart(lastClosedEnd(payroll.closures), today, rules), today);
    if (problem) return { ok: false, error: problem };
    const changes = cutoffChanges(rules, draft);
    if (changes.length === 0) return { ok: false, error: "Nothing was changed." };
    const next = rulesAfter(rules, draft);
    const moved = movedExtrasProblem(payroll.extras ?? [], payroll.closures, rules, next);
    if (moved) return { ok: false, error: moved };
    const saved: CutoffFile = {
      rules: next,
      history: [...historyFromFile(file), { at: now.toISOString(), by, changes }],
    };
    await writeJson(CUTOFFS_FILE, saved);
    return { ok: true, message: "Cut-off saved." };
  });
}
