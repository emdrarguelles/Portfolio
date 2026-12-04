// Payroll → Cut-off rules (P3a): no file access, so they can be checked on
// their own. lib/data/payroll.ts feeds them the saved records.
//
// Locked with the developer (2026-12-03), matching their spreadsheets:
// - Cut-offs run 11–25 and 26–10 (the 26–10 one crosses into next month).
// - A shift counts on the day it was clocked in (Manila). With several
//   shifts in a day, In = the first clock-in and Out = the last clock-out.
//   Removed records never count (liveShifts).
// - Times are used to the minute, seconds dropped (the sheet uses HOUR() and
//   MINUTE()).
// - Late: minutes from the day's schedule start to the first In. Up to 5
//   minutes is grace (0); past that, every minute counts (6:37 for 6:30 = 7).
// - Suggested OT: time from first In to last Out past 9 hours (8 work + 1
//   break), in hours; counted only when over 1 hour, then whole hours
//   (sheet: =IF(I>1, TRUNC(I), "")). 1 h 30 m past → 1; exactly 1 h → 0.
//   Same rule on rest days. A manager approves it (P3b).
// - Rest-day pay only when that DATE's schedule (after any change) says
//   Rest Day; a swapped day is a normal working day.
// - Day kind = rest day or not × holiday type. Night differential doesn't
//   apply (store hours 7 AM–9 PM).
// - P3b: a manager approves OT per day (whole hours, 0 to the suggested
//   amount) and marks "Not marked" days Absent or Leave. A closed cut-off
//   keeps a saved copy of everything (see ClosedCutoff).
// No money here: rates and payslips come later (P5).
import { addDays, formatShortDay, getShopToday } from "./date";
import type { PayFields } from "./pay-info";
import type { PayExtras } from "./payslip";
import { liveShifts, type Shift } from "./timeclock";
import type { StaffRef } from "./staff-rules";
import { weekdayOf, type DayChange, type DayPlan, type Holiday, type UsualWeek, scheduleFor } from "./schedule";

export const GRACE_MINUTES = 5;
/** OT starts after this many minutes on the clock (8 h work + 1 h break) */
export const OT_AFTER_MINUTES = 9 * 60;

// ---------- Cut-offs ----------

export type Cutoff = { from: string; to: string };

const ymd = (y: number, m: number, d: number) =>
  `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** The cut-off a date falls in: 11–25, or 26 to the 10th of next month. */
export function cutoffFor(date: string): Cutoff {
  const [y, m, d] = date.split("-").map(Number);
  if (d >= 11 && d <= 25) return { from: ymd(y, m, 11), to: ymd(y, m, 25) };
  if (d >= 26) {
    const next = m === 12 ? { y: y + 1, m: 1 } : { y, m: m + 1 };
    return { from: ymd(y, m, 26), to: ymd(next.y, next.m, 10) };
  }
  const prev = m === 1 ? { y: y - 1, m: 12 } : { y, m: m - 1 };
  return { from: ymd(prev.y, prev.m, 26), to: ymd(y, m, 10) };
}

export const previousCutoff = (c: Cutoff) => cutoffFor(addDays(c.from, -1));
export const nextCutoff = (c: Cutoff) => cutoffFor(addDays(c.to, 1));

/**
 * ?from=… → a cut-off. Must be the first day of a cut-off and not after the
 * one containing today; anything else means the current cut-off.
 */
export function pickCutoff(rawFrom: unknown, today: string): Cutoff {
  const current = cutoffFor(today);
  if (typeof rawFrom !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(rawFrom)) return current;
  if (Number.isNaN(Date.parse(`${rawFrom}T00:00:00Z`))) return current;
  const picked = cutoffFor(rawFrom);
  return picked.from === rawFrom && picked.from <= current.from ? picked : current;
}

// ---------- One day ----------

export type DayKind = "normal" | "regular" | "special" | "rest" | "rest_special" | "rest_regular";

export const DAY_KIND_LABEL: Record<DayKind, string> = {
  normal: "Normal",
  regular: "Regular holiday",
  special: "Special holiday",
  rest: "Rest day",
  rest_special: "Rest day + Special holiday",
  rest_regular: "Rest day + Regular holiday",
};

export const DAY_KINDS = Object.keys(DAY_KIND_LABEL) as DayKind[];

/**
 * present    = clocked in that day
 * rest       = rest day, not clocked in
 * not_marked = a past working day with no clock-in, not marked yet
 * absent / leave = a not-marked day a manager marked
 * no_schedule= a past day with no schedule and no clock-in
 * not_yet    = today or later, not clocked in yet
 */
export type Attendance = "present" | "rest" | "not_marked" | "absent" | "leave" | "no_schedule" | "not_yet";

export const ATTENDANCE_LABEL: Record<Attendance, string> = {
  present: "Present",
  rest: "Rest Day",
  not_marked: "Not marked",
  absent: "Absent",
  leave: "On Leave",
  no_schedule: "No schedule",
  not_yet: "Not yet",
};

export type PayrollDay = {
  date: string;
  plan: DayPlan;
  /** The date's schedule was changed from the usual week */
  changed: boolean;
  holiday: Pick<Holiday, "name" | "type"> | null;
  /** ISO; null = no clock-in */
  firstIn: string | null;
  /** ISO; null = none, or still clocked in */
  lastOut: string | null;
  stillIn: boolean;
  /** Whole minutes worked (each shift cut to whole minutes; an open shift counts to now) */
  minutes: number;
  /** null = can't tell (no clock-in, or no start time that day) */
  late: number | null;
  otHours: number;
  /** Approved OT hours (never more than otHours) */
  approvedOt: number;
  /** Who last set the approved OT; null = never */
  otBy: Stamp | null;
  /** Who marked Absent / Leave; null = not marked */
  markBy: Stamp | null;
  kind: DayKind;
  attendance: Attendance;
};

/** Who did something, and when (ISO) */
export type Stamp = { at: string; by: StaffRef };

export type MarkValue = "absent" | "leave";

/** A manager's marks on one person's day (data/payroll.json). */
export type DayMark = {
  staffId: string;
  date: string;
  ot?: { hours: number } & Stamp;
  mark?: { value: MarkValue } & Stamp;
};

const wholeMinute = (iso: string) => Math.floor(Date.parse(iso) / 60_000);

/** Late minutes for a first In against a "HH:MM" start (Manila). */
export function lateMinutes(date: string, start: string, firstIn: string): number {
  const startMin = Date.parse(`${date}T${start}:00+08:00`) / 60_000;
  const late = wholeMinute(firstIn) - startMin;
  return late > GRACE_MINUTES ? late : 0;
}

/** Suggested OT hours for a day's first In and last Out. */
export function suggestedOtHours(firstIn: string, lastOut: string): number {
  const past = (wholeMinute(lastOut) - wholeMinute(firstIn) - OT_AFTER_MINUTES) / 60;
  return past > 1 ? Math.trunc(past) : 0;
}

export function dayKindOf(rest: boolean, holiday: Holiday["type"] | null): DayKind {
  if (rest) return holiday === "regular" ? "rest_regular" : holiday === "special" ? "rest_special" : "rest";
  return holiday ?? "normal";
}

export type PayrollInputs = {
  shifts: Shift[];
  weeks: UsualWeek[];
  changes: DayChange[];
  holidays: Holiday[];
  marks?: DayMark[];
};

/** One person's days in a cut-off. `nowMs` is "now" (open shifts count to it; today and later are "not yet"). */
export function payrollDays(staffId: string, cutoff: Cutoff, inputs: PayrollInputs, nowMs: number): PayrollDay[] {
  const today = getShopToday(new Date(nowMs));
  const mine = liveShifts(inputs.shifts).filter((s) => s.staff.id === staffId);
  const days: PayrollDay[] = [];
  for (let date = cutoff.from; date <= cutoff.to; date = addDays(date, 1)) {
    const resolved = scheduleFor(staffId, date, inputs.weeks, inputs.changes);
    const plan = resolved.plan;
    const holiday = inputs.holidays.find((h) => h.date === date) ?? null;
    const shifts = mine
      .filter((s) => getShopToday(new Date(s.clockIn)) === date)
      .sort((a, b) => a.clockIn.localeCompare(b.clockIn));

    let minutes = 0;
    let stillIn = false;
    let lastOut: string | null = null;
    for (const s of shifts) {
      if (s.clockOut) {
        minutes += Math.max(0, Math.floor((Date.parse(s.clockOut) - Date.parse(s.clockIn)) / 60_000));
        if (!lastOut || s.clockOut > lastOut) lastOut = s.clockOut;
      } else {
        stillIn = true;
        minutes += Math.max(0, Math.floor((nowMs - Date.parse(s.clockIn)) / 60_000));
      }
    }
    const firstIn = shifts[0]?.clockIn ?? null;
    if (stillIn) lastOut = null;

    const rest = plan !== null && "rest" in plan;
    const start = plan !== null && "start" in plan ? plan.start : null;
    const marks = inputs.marks?.find((m) => m.staffId === staffId && m.date === date);
    const unmarked: Attendance = firstIn
      ? "present"
      : rest
        ? "rest"
        : date >= today
          ? "not_yet"
          : plan === null
            ? "no_schedule"
            : "not_marked";
    // A mark only applies while the day still has no clock-in
    const attendance: Attendance = unmarked === "not_marked" && marks?.mark ? marks.mark.value : unmarked;
    const otHours = firstIn && lastOut ? suggestedOtHours(firstIn, lastOut) : 0;

    days.push({
      date,
      plan,
      changed: resolved.source === "changed",
      holiday: holiday && { name: holiday.name, type: holiday.type },
      firstIn,
      lastOut,
      stillIn,
      minutes,
      late: firstIn && start ? lateMinutes(date, start, firstIn) : null,
      otHours,
      approvedOt: Math.min(marks?.ot?.hours ?? 0, otHours),
      otBy: marks?.ot ? { at: marks.ot.at, by: marks.ot.by } : null,
      markBy: attendance === "absent" || attendance === "leave" ? { at: marks!.mark!.at, by: marks!.mark!.by } : null,
      kind: dayKindOf(rest, holiday?.type ?? null),
      attendance,
    });
  }
  return days;
}

// ---------- Summary ----------

export type PayrollSummary = {
  daysWorked: number;
  /** Days worked whose schedule said Rest Day */
  restDaysWorked: number;
  notMarked: number;
  absent: number;
  leave: number;
  noSchedule: number;
  lateMinutes: number;
  /** Suggested OT hours by day kind (only kinds with any) */
  ot: Partial<Record<DayKind, number>>;
  otTotal: number;
  /** Approved OT hours by day kind (only kinds with any) */
  approvedOt: Partial<Record<DayKind, number>>;
  approvedOtTotal: number;
  minutes: number;
};

export function summarizeDays(days: PayrollDay[]): PayrollSummary {
  const sum: PayrollSummary = {
    daysWorked: 0,
    restDaysWorked: 0,
    notMarked: 0,
    absent: 0,
    leave: 0,
    noSchedule: 0,
    lateMinutes: 0,
    ot: {},
    otTotal: 0,
    approvedOt: {},
    approvedOtTotal: 0,
    minutes: 0,
  };
  for (const d of days) {
    if (d.attendance === "present") {
      sum.daysWorked++;
      if (d.kind.startsWith("rest")) sum.restDaysWorked++;
    }
    if (d.attendance === "not_marked") sum.notMarked++;
    if (d.attendance === "absent") sum.absent++;
    if (d.attendance === "leave") sum.leave++;
    if (d.attendance === "no_schedule") sum.noSchedule++;
    if (d.approvedOt > 0) {
      sum.approvedOt[d.kind] = (sum.approvedOt[d.kind] ?? 0) + d.approvedOt;
      sum.approvedOtTotal += d.approvedOt;
    }
    sum.lateMinutes += d.late ?? 0;
    sum.minutes += d.minutes;
    if (d.otHours > 0) {
      sum.ot[d.kind] = (sum.ot[d.kind] ?? 0) + d.otHours;
      sum.otTotal += d.otHours;
    }
  }
  return sum;
}

/** Weekday short name for a date, "Mon" */
export const weekdayShort = (date: string) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][weekdayOf(date)];

// ---------- People, closing ----------

export type CutoffPerson = {
  id: string;
  name: string;
  active: boolean;
  days: PayrollDay[];
  summary: PayrollSummary;
};

/** A closed cut-off: the copy saved when it was closed (data/payroll.json). */
export type ClosedCutoff = {
  from: string;
  to: string;
  closed: Stamp;
  people: CutoffPerson[];
  /**
   * Each person's pay info when it was closed (staff id → fields), so a raise
   * later doesn't change a closed cut-off. Missing on cut-offs closed before
   * P5b (2026-12-03): those use the current pay info.
   */
  pay?: Record<string, PayFields>;
  /** The typed payslip amounts when it was closed (staff id → amounts; P5c) */
  extras?: Record<string, PayExtras>;
  /** Set when a manager reopened it; the copy then no longer applies */
  reopened?: Stamp & { reason: string };
};

export const REOPEN_REASON_MIN = 3;
export const REOPEN_REASON_MAX = 200;

/** Why this OT can't be approved, or null. `day` is the live day. */
export function approveOtProblem(day: PayrollDay | undefined, hours: unknown): string | null {
  if (!day || day.otHours <= 0) return "This day has no suggested overtime. Reload the page.";
  if (typeof hours !== "number" || !Number.isInteger(hours) || hours < 0 || hours > day.otHours) {
    return `Pick whole hours from 0 to ${day.otHours}.`;
  }
  return null;
}

/** Why this day can't be marked (value null = clear the mark), or null. */
export function markProblem(day: PayrollDay | undefined, value: unknown): string | null {
  if (!day) return "That day is not in this cut-off. Reload the page.";
  if (value !== null && value !== "absent" && value !== "leave") return "Pick Absent or On Leave.";
  if (!["not_marked", "absent", "leave"].includes(day.attendance)) {
    return "Only a past working day with no clock-in can be marked Absent or On Leave. Reload the page.";
  }
  return null;
}

/** Why the cut-off can't be closed yet, or null. */
export function closeProblem(cutoff: Cutoff, today: string, people: CutoffPerson[]): string | null {
  if (today <= cutoff.to) {
    return `This cut-off runs until ${formatShortDay(cutoff.to)}. It can be closed from ${formatShortDay(addDays(cutoff.to, 1))}.`;
  }
  const open = people.filter((p) => p.summary.notMarked > 0);
  if (open.length > 0) {
    const list = open.map((p) => `${p.name} (${p.summary.notMarked})`).join(", ");
    return `Mark every "Not marked" day as Absent or On Leave first: ${list}.`;
  }
  return null;
}

/** The closed copy for this cut-off, if it is closed now (latest close not reopened). */
export function activeClosure(closures: ClosedCutoff[], from: string): ClosedCutoff | null {
  const mine = closures.filter((c) => c.from === from).sort((a, b) => a.closed.at.localeCompare(b.closed.at));
  const last = mine[mine.length - 1];
  return last && !last.reopened ? last : null;
}

/** Is `date` inside a closed cut-off? Returns that cut-off, or null. */
export function closedCutoffOn(closures: ClosedCutoff[], date: string): ClosedCutoff | null {
  return activeClosure(closures, cutoffFor(date).from);
}
