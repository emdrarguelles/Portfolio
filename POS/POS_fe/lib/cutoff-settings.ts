// Payroll cut-off setting (Payroll → Cut-off → Edit Cut-off), locked with the
// developer 2026-12-04. Pure: no file access, so the browser, the server and
// the check scripts share it. Store: lib/data/cutoff-settings.ts.
//
// - Two patterns: twice a month (two start days) or monthly (one start day).
//   Start days 1–28, so every month has them. Each cut-off runs from its
//   start day to the day before the next start day.
// - Twice a month: each cut-off at least 10 days, so the start days are 10
//   to 18 days apart. Basic pay = monthly ÷ 2 (unchanged); monthly: the
//   full monthly rate and full SSS / PhilHealth / Pag-IBIG (`perMonth`).
// - A pay day per cut-off (1–31). A cut-off is paid on the first date with
//   that day number on or after its last day; a shorter month uses its last
//   day. The shop's own setting (11 / 26, paid the 30th / 15th) gives the
//   same pay dates as before: 26–10 → the 15th, 11–25 → the 30th
//   (February: its last day).
// - A change starts on a date the manager picks (a start day of the new
//   pattern, after the last closed cut-off). Cut-offs before it keep the
//   old pattern; the old cut-off running into it ends the day before (one
//   shorter cut-off, Basic still worked out as before). Saving again
//   replaces any change starting on or after the new start date.
// - Before the first save: 11 and 26, paid on the 30th and the 15th.
import { addDays, formatLongDay } from "./date";
import { activeClosure, type ClosedCutoff } from "./payroll";
import type { StaffRef } from "./staff-rules";

export type CutoffKind = "twice" | "monthly";

export const CUTOFF_KIND_LABEL: Record<CutoffKind, string> = {
  twice: "Twice a month",
  monthly: "Once a month",
};

/**
 * One pattern. `starts` = start days in order (2 for twice a month, 1 for
 * monthly); `payDays[i]` = pay day of the cut-off starting on `starts[i]`.
 */
export type CutoffPattern = { kind: CutoffKind; starts: number[]; payDays: number[] };

/** A pattern in force from `startsOn` (first rule: from the beginning) */
export type CutoffRule = CutoffPattern & { startsOn: string };

/** Before the first save: the shop's own cut-off */
export const DEFAULT_PATTERN: CutoffPattern = { kind: "twice", starts: [11, 26], payDays: [30, 15] };
/** The first rule's start: earlier than any real date */
export const BEGINNING = "0001-01-01";
export const DEFAULT_RULES: CutoffRule[] = [{ ...DEFAULT_PATTERN, startsOn: BEGINNING }];

export const START_DAY_MAX = 28;
export const PAY_DAY_MAX = 31;
export const MIN_CUTOFF_DAYS = 10;
/** How far ahead "Starts on" offers dates */
export const START_AHEAD_DAYS = 183;

/** A cut-off with its pay date and how many there are a month */
export type CutoffPeriod = { from: string; to: string; payDate: string; perMonth: 1 | 2 };

// ---------- Calendar helpers ----------

const ymd = (y: number, m: number, d: number) =>
  `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

const parts = (date: string) => date.split("-").map(Number) as [number, number, number];

const nextMonth = (y: number, m: number) => (m === 12 ? { y: y + 1, m: 1 } : { y, m: m + 1 });
const prevMonth = (y: number, m: number) => (m === 1 ? { y: y - 1, m: 12 } : { y, m: m - 1 });

/** Days in a month (m 1–12) */
export function monthDays(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** "1st", "2nd", "23rd", "30th" */
export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  const last = n % 10;
  return `${n}${last === 1 ? "st" : last === 2 ? "nd" : last === 3 ? "rd" : "th"}`;
}

// ---------- One pattern ----------

const perMonthOf = (p: CutoffPattern): 1 | 2 => (p.kind === "monthly" ? 1 : 2);

/** The latest start date on or before `date`, and which start it is */
function startOnOrBefore(date: string, starts: number[]): { start: string; index: number } {
  const [y, m, d] = parts(date);
  for (let i = starts.length - 1; i >= 0; i--) {
    if (d >= starts[i]) return { start: ymd(y, m, starts[i]), index: i };
  }
  const prev = prevMonth(y, m);
  return { start: ymd(prev.y, prev.m, starts[starts.length - 1]), index: starts.length - 1 };
}

/** The start date after the one at `index` in the month of `start` */
function followingStart(start: string, index: number, starts: number[]): string {
  const [y, m] = parts(start);
  if (index < starts.length - 1) return ymd(y, m, starts[index + 1]);
  const next = nextMonth(y, m);
  return ymd(next.y, next.m, starts[0]);
}

/** First date with day number `payDay` (or the month's last day) on or after `to` */
export function payDateFor(to: string, payDay: number): string {
  const [y, m] = parts(to);
  const here = ymd(y, m, Math.min(payDay, monthDays(y, m)));
  if (here >= to) return here;
  const next = nextMonth(y, m);
  return ymd(next.y, next.m, Math.min(payDay, monthDays(next.y, next.m)));
}

/** The cut-off `date` falls in under one pattern (no change-over) */
export function patternCutoff(date: string, p: CutoffPattern): CutoffPeriod & { index: number } {
  const { start, index } = startOnOrBefore(date, p.starts);
  const to = addDays(followingStart(start, index, p.starts), -1);
  return { from: start, to, payDate: payDateFor(to, p.payDays[index]), perMonth: perMonthOf(p), index };
}

// ---------- The rules over time ----------

/** Rules sorted by start; an empty or broken list → the default */
export function sortedRules(rules: CutoffRule[]): CutoffRule[] {
  const list = rules
    .filter((r) => typeof r?.startsOn === "string")
    .sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  return list.length > 0 ? list : DEFAULT_RULES;
}

/** The rule in force on `date` (index into the sorted list) */
function ruleIndexOn(date: string, rules: CutoffRule[]): number {
  let found = 0;
  rules.forEach((r, i) => {
    if (r.startsOn <= date) found = i;
  });
  return found;
}

/** The pattern in force on `date` */
export function ruleOn(date: string, rules: CutoffRule[]): CutoffRule {
  const list = sortedRules(rules);
  return list[ruleIndexOn(date, list)];
}

/**
 * The cut-off a date falls in. Uses the pattern in force on that date; the
 * last cut-off before a change ends the day before the change starts.
 */
export function cutoffFor(date: string, rules: CutoffRule[]): CutoffPeriod {
  const list = sortedRules(rules);
  const i = ruleIndexOn(date, list);
  const c = patternCutoff(date, list[i]);
  const from = c.from < list[i].startsOn ? list[i].startsOn : c.from;
  const nextStart = list[i + 1]?.startsOn;
  const to = nextStart && c.to >= nextStart ? addDays(nextStart, -1) : c.to;
  // A shortened change-over cut-off is paid by its own (earlier) last day
  return { from, to, payDate: payDateFor(to, list[i].payDays[c.index]), perMonth: c.perMonth };
}

export const previousCutoff = (c: { from: string }, rules: CutoffRule[]) => cutoffFor(addDays(c.from, -1), rules);
export const nextCutoff = (c: { to: string }, rules: CutoffRule[]) => cutoffFor(addDays(c.to, 1), rules);

/**
 * ?from=… → a cut-off. Must be the first day of a cut-off and not after the
 * one containing today; anything else means the current cut-off.
 */
export function pickCutoff(rawFrom: unknown, today: string, rules: CutoffRule[]): CutoffPeriod {
  const current = cutoffFor(today, rules);
  if (typeof rawFrom !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(rawFrom)) return current;
  if (Number.isNaN(Date.parse(`${rawFrom}T00:00:00Z`))) return current;
  const picked = cutoffFor(rawFrom, rules);
  return picked.from === rawFrom && picked.from <= current.from ? picked : current;
}

// ---------- Words on screen ----------

/** "11–25 and 26–10 of the next month, paid on the 30th and the 15th" */
export function describePattern(p: CutoffPattern): string {
  const span = (i: number) => {
    const start = p.starts[i];
    const last = i < p.starts.length - 1 ? p.starts[i + 1] - 1 : p.starts[0] - 1;
    if (i < p.starts.length - 1) return `${start}–${last}`;
    return last === 0 ? `${start}–end of the month` : `${start}–${last} of the next month`;
  };
  const spans = p.starts.map((_, i) => span(i)).join(" and ");
  const pays = p.payDays.map((d) => `the ${ordinal(d)}`).join(" and ");
  const short = p.payDays.some((d) => d > 28) ? " (a shorter month: its last day)" : "";
  return p.kind === "monthly"
    ? `Once a month, ${spans}, paid on ${pays}${short}`
    : `Twice a month, ${spans}, paid on ${pays}${short}`;
}

// ---------- Saving ----------

export type CutoffDraft = CutoffPattern & { startsOn: string };

type Checked = { ok: true; draft: CutoffDraft } | { ok: false; error: string };

const isDay = (v: unknown, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= max;

/** Re-checks a draft sent from the browser (shape and pattern; not the start date's place). */
export function checkCutoffDraft(raw: unknown): Checked {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const kind = r.kind;
  if (kind !== "twice" && kind !== "monthly") return { ok: false, error: "Pick Twice a month or Once a month." };
  const count = kind === "twice" ? 2 : 1;
  const starts = r.starts;
  const payDays = r.payDays;
  if (!Array.isArray(starts) || starts.length !== count || !starts.every((d) => isDay(d, START_DAY_MAX))) {
    return { ok: false, error: `Pick each start day from 1 to ${START_DAY_MAX}.` };
  }
  if (!Array.isArray(payDays) || payDays.length !== count || !payDays.every((d) => isDay(d, PAY_DAY_MAX))) {
    return { ok: false, error: `Pick each pay day from 1 to ${PAY_DAY_MAX}.` };
  }
  if (kind === "twice") {
    const [a, b] = starts as number[];
    if (a >= b) return { ok: false, error: "The second cut-off must start on a later day than the first." };
    if (b - a < MIN_CUTOFF_DAYS || b - a > 28 - MIN_CUTOFF_DAYS) {
      return {
        ok: false,
        error: `Each cut-off must be at least ${MIN_CUTOFF_DAYS} days. Pick start days ${MIN_CUTOFF_DAYS} to ${28 - MIN_CUTOFF_DAYS} days apart.`,
      };
    }
  }
  if (typeof r.startsOn !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(r.startsOn)) {
    return { ok: false, error: "Pick the date the new cut-off starts on." };
  }
  return {
    ok: true,
    draft: { kind, starts: starts as number[], payDays: payDays as number[], startsOn: r.startsOn },
  };
}

/**
 * The earliest day a change may start: the day after the last closed
 * cut-off; with nothing closed, the first day of the current cut-off.
 */
export function earliestStart(lastClosedTo: string | null, today: string, rules: CutoffRule[]): string {
  return lastClosedTo ? addDays(lastClosedTo, 1) : cutoffFor(today, rules).from;
}

/** The dates a pattern's cut-offs start on, from `earliest` to `latest` */
export function startDates(p: Pick<CutoffPattern, "starts">, earliest: string, latest: string): string[] {
  const out: string[] = [];
  for (let date = earliest; date <= latest; date = addDays(date, 1)) {
    if (p.starts.includes(Number(date.slice(8)))) out.push(date);
  }
  return out;
}

/** Why a draft can't start on its date, or null */
export function startProblem(draft: CutoffDraft, earliest: string, today: string): string | null {
  const latest = addDays(today, START_AHEAD_DAYS);
  if (!startDates(draft, earliest, latest).includes(draft.startsOn)) {
    return `Pick a start date from the list: a start day of the new cut-off, from ${formatLongDay(earliest)} on.`;
  }
  return null;
}

/** The rules after saving a draft: earlier rules kept, any from its date on replaced */
export function rulesAfter(rules: CutoffRule[], draft: CutoffDraft): CutoffRule[] {
  // The first rule starts at BEGINNING, so something earlier is always kept
  const kept = sortedRules(rules).filter((r) => r.startsOn < draft.startsOn);
  const added: CutoffRule = {
    kind: draft.kind,
    starts: draft.starts,
    payDays: draft.payDays,
    startsOn: draft.startsOn,
  };
  return [...kept, added];
}

const samePattern = (a: CutoffPattern, b: CutoffPattern) =>
  a.kind === b.kind && a.starts.join() === b.starts.join() && a.payDays.join() === b.payDays.join();

/** History lines for one save; [] = nothing would change */
export function cutoffChanges(before: CutoffRule[], draft: CutoffDraft): string[] {
  const old = sortedRules(before);
  const replaced = old.filter((r) => r.startsOn >= draft.startsOn);
  const was = ruleOn(addDays(draft.startsOn, -1), old);
  if (replaced.length === 0 && samePattern(was, draft)) return [];
  if (replaced.length === 1 && replaced[0].startsOn === draft.startsOn && samePattern(replaced[0], draft)) return [];
  const lines = [`From ${formatLongDay(draft.startsOn)}: ${describePattern(draft)}.`, `Was: ${describePattern(was)}.`];
  for (const r of replaced)
    lines.push(`Replaces the change set for ${formatLongDay(r.startsOn)}: ${describePattern(r)}.`);
  return lines;
}

/** The last day of the latest cut-off that is closed now (reopened ones left out), or null */
export function lastClosedEnd(closures: ClosedCutoff[]): string | null {
  let last: string | null = null;
  for (const from of new Set(closures.map((c) => c.from))) {
    const active = activeClosure(closures, from);
    if (active && (last === null || active.to > last)) last = active.to;
  }
  return last;
}

/** A row of typed payslip amounts (Allowance, …) saved on a cut-off's first day */
type ExtrasRow = { from: string; allowance: number; incentives: number; miscEarning: number; miscDeduction: number };

/**
 * Typed amounts are kept by their cut-off's first day. Why this change can't
 * be saved because it would move an open cut-off holding amounts, or null.
 */
export function movedExtrasProblem(
  rows: ExtrasRow[],
  closures: ClosedCutoff[],
  before: CutoffRule[],
  after: CutoffRule[],
): string | null {
  for (const row of rows) {
    if (!(row.allowance || row.incentives || row.miscEarning || row.miscDeduction)) continue;
    if (activeClosure(closures, row.from)) continue; // closed: its saved copy keeps its dates
    const was = cutoffFor(row.from, before);
    if (was.from !== row.from) continue; // already not a cut-off's first day: nothing to move
    const now = cutoffFor(row.from, after);
    if (now.from !== was.from || now.to !== was.to) {
      return `Payslip amounts (Allowance, Incentives or Misc.) are typed in for the cut-off ${formatLongDay(was.from)} to ${formatLongDay(was.to)}, and this change would move its dates. Pick a later start date, or set those amounts to 0 first.`;
    }
  }
  return null;
}

/** One save in the history */
export type CutoffEdit = { at: string; by: StaffRef; changes: string[] };

/** What data/cutoffs.json holds */
export type CutoffFile = { rules: CutoffRule[]; history: CutoffEdit[] };

/** Reads the file's rules; missing or broken → the default */
export function rulesFromFile(raw: unknown): CutoffRule[] {
  const rules = (raw as { rules?: unknown } | null)?.rules;
  if (!Array.isArray(rules)) return DEFAULT_RULES;
  const ok = rules.filter(
    (r): r is CutoffRule =>
      typeof r === "object" &&
      r !== null &&
      typeof r.startsOn === "string" &&
      (r.kind === "twice" || r.kind === "monthly") &&
      Array.isArray(r.starts) &&
      Array.isArray(r.payDays) &&
      r.starts.length === (r.kind === "twice" ? 2 : 1) &&
      r.payDays.length === r.starts.length,
  );
  return sortedRules(ok);
}

export const historyFromFile = (raw: unknown): CutoffEdit[] => {
  const h = (raw as { history?: unknown } | null)?.history;
  return Array.isArray(h) ? (h as CutoffEdit[]) : [];
};
