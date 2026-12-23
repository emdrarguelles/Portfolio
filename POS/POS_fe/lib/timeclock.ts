// Time clock rules that the browser can use too (no file access): what a
// shift looks like and what a manager's correction may change. The server
// checks them again (lib/data/timeclock.ts).
//
// A shift starts when someone clocks in and ends when they clock out.
// Managers can fix a clock-in or clock-out time, or add a missing clock-out;
// every fix keeps who made it, when, why, and the old time.
import { addDays, formatDateTime, formatTime, getShopToday } from "./date";
import type { StaffRef } from "./staff-rules";

export type ClockDirection = "in" | "out";

export const isClockDirection = (value: unknown): value is ClockDirection => value === "in" || value === "out";

export type ShiftField = "clockIn" | "clockOut";

export const FIELD_LABEL: Record<ShiftField, string> = { clockIn: "Clock in", clockOut: "Clock out" };

export type ShiftChange = {
  field: ShiftField;
  /** ISO time before the fix; null = there was no clock-out */
  from: string | null;
  to: string;
};

export type ShiftEdit = {
  /** ISO time the fix was saved */
  at: string;
  by: StaffRef;
  reason: string;
  changes: ShiftChange[];
};

export type Shift = {
  id: string;
  staff: StaffRef;
  branchId: number;
  branchName: string;
  /** ISO times */
  clockIn: string;
  /** null while still clocked in */
  clockOut: string | null;
  edits: ShiftEdit[];
  /** Set when a manager added this record on Time Records (it wasn't clocked) */
  added?: ShiftNote;
  /**
   * Set when a manager removed this record. It is kept (shown crossed out on
   * Time Records) but counts nowhere: not on the Staff page or in payroll.
   */
  removed?: ShiftNote;
};

/** Who did something to a record, when (ISO) and why */
export type ShiftNote = { at: string; by: StaffRef; reason: string };

/** Records that count: everything except removed ones. */
export const liveShifts = <T extends Pick<Shift, "removed">>(shifts: T[]): T[] => shifts.filter((s) => !s.removed);

export const REASON_MIN = 3;
export const REASON_MAX = 200;
export const MAX_SHIFT_HOURS = 24;
/** Times are picked to the minute, so "now" gets a minute of slack. */
const FUTURE_SLACK_MS = 60_000;

/** Minutes worked; null while still clocked in. */
export function workedMinutes(shift: Pick<Shift, "clockIn" | "clockOut">): number | null {
  if (!shift.clockOut) return null;
  return (Date.parse(shift.clockOut) - Date.parse(shift.clockIn)) / 60_000;
}

/** Two shifts overlap if each starts before the other ends (an open shift never ends). */
export function overlaps(a: Pick<Shift, "clockIn" | "clockOut">, b: Pick<Shift, "clockIn" | "clockOut">): boolean {
  const aEnd = a.clockOut ? Date.parse(a.clockOut) : Infinity;
  const bEnd = b.clockOut ? Date.parse(b.clockOut) : Infinity;
  return Date.parse(a.clockIn) < bEnd && Date.parse(b.clockIn) < aEnd;
}

export type DayWork = {
  /** First clock-in that day (ISO), or null */
  firstIn: string | null;
  /** Last clock-out that day (ISO); null when none, or still clocked in */
  lastOut: string | null;
  /** Whole minutes worked on shifts clocked in that day; a shift still open counts up to `nowMs` */
  minutes: number;
  /** Still clocked in on a shift that started that day */
  open: boolean;
};

/**
 * One person's work on one Manila day (Staff page day strip): shifts that
 * were clocked in on that day.
 */
export function dayWork(shifts: Shift[], staffId: string, day: string, nowMs: number): DayWork {
  const mine = liveShifts(shifts)
    .filter((s) => s.staff.id === staffId && getShopToday(new Date(s.clockIn)) === day)
    .sort((a, b) => a.clockIn.localeCompare(b.clockIn));
  if (mine.length === 0) return { firstIn: null, lastOut: null, minutes: 0, open: false };
  let minutes = 0;
  let open = false;
  let lastOut: string | null = null;
  for (const s of mine) {
    if (s.clockOut) {
      minutes += Math.max(0, Math.floor(workedMinutes(s)!));
      if (!lastOut || s.clockOut > lastOut) lastOut = s.clockOut;
    } else {
      open = true;
      minutes += Math.max(0, Math.floor((nowMs - Date.parse(s.clockIn)) / 60_000));
    }
  }
  return { firstIn: mine[0].clockIn, lastOut: open ? null : lastOut, minutes, open };
}

export type StaffHoursRow = {
  /** Manila day, "2026-12-03" */
  date: string;
  staffId: string;
  /** Today's name; a person no longer on the list keeps the shift's name */
  name: string;
} & DayWork;

/**
 * Staff → Download CSV: one row per person per day they clocked in, in
 * from..to (Manila days), by date then name. Same rule as the cards
 * (`dayWork`): each record counts on its clock-in day, removed records
 * don't count, a record still open counts up to `nowMs`.
 */
export function staffHoursRows(
  shifts: Shift[],
  from: string,
  to: string,
  nowMs: number,
  names: ReadonlyMap<string, string> = new Map(),
): StaffHoursRow[] {
  const seen = new Map<string, { date: string; staffId: string; name: string }>();
  for (const s of liveShifts(shifts)) {
    const date = getShopToday(new Date(s.clockIn));
    if (date < from || date > to) continue;
    const key = `${date}|${s.staff.id}`;
    if (!seen.has(key)) seen.set(key, { date, staffId: s.staff.id, name: names.get(s.staff.id) ?? s.staff.name });
  }
  return [...seen.values()]
    .map((r) => ({ ...r, ...dayWork(shifts, r.staffId, r.date, nowMs) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
}

/**
 * The same rows for one branch or all of them: each record counts for the
 * branch it was clocked in at (older records without one: branch 1). Under
 * "all" a person who worked at two branches on a day gets one row per
 * branch, each with that branch's hours; `branchId` says which.
 */
export function staffHoursRowsByBranch(
  shifts: Shift[],
  from: string,
  to: string,
  nowMs: number,
  branchIds: readonly number[],
  names: ReadonlyMap<string, string> = new Map(),
): (StaffHoursRow & { branchId: number })[] {
  const branchOf = (s: Shift) => s.branchId ?? 1;
  return branchIds
    .flatMap((id) =>
      staffHoursRows(
        shifts.filter((s) => branchOf(s) === id),
        from,
        to,
        nowMs,
        names,
      ).map((r) => ({ ...r, branchId: id })),
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name) || a.branchId - b.branchId);
}

/** 548 → "9 hrs 8 mins" */
export function formatHoursMins(minutes: number): string {
  const m = Math.max(0, Math.floor(minutes));
  return `${Math.floor(m / 60)} hrs ${m % 60} mins`;
}

/** "8:02 AM" for a time today (Manila), "Dec 1, 2026, 8:02 AM" for an earlier day. */
export function clockTimeLabel(iso: string, now: Date = new Date()): string {
  return getShopToday(new Date(iso)) === getShopToday(now) ? formatTime(iso) : formatDateTime(iso);
}

export type ShiftTimes = { clockIn: string; clockOut: string | null };

export function tidyReason(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

/** What a fix would change, field by field (empty = nothing changed). */
export function correctionChanges(shift: ShiftTimes, next: ShiftTimes): ShiftChange[] {
  const changes: ShiftChange[] = [];
  if (next.clockIn !== shift.clockIn) changes.push({ field: "clockIn", from: shift.clockIn, to: next.clockIn });
  if (next.clockOut && next.clockOut !== shift.clockOut) {
    changes.push({ field: "clockOut", from: shift.clockOut, to: next.clockOut });
  }
  return changes;
}

/**
 * Why a manager's fix can't be saved, or null if it can. `others` are the
 * same person's other shifts. Times are ISO; clockOut null = leave it open.
 */
export function correctionProblem(
  shift: Shift,
  others: Shift[],
  next: ShiftTimes,
  reason: string,
  nowMs: number,
): string | null {
  if (shift.removed) return "This record was removed, so it can't be changed.";
  if (shift.clockOut && !next.clockOut) return "A clock-out can't be removed. Change it to the right time instead.";
  if (correctionChanges(shift, next).length === 0) return "Nothing was changed. Edit a time first.";
  return (
    timesProblem(
      shift.staff.name,
      others.filter((o) => o.id !== shift.id),
      next,
      nowMs,
    ) ?? reasonProblem(reason, "change")
  );
}

/** Times that can't be saved (future, backwards, too long, overlapping), or null. Removed records never clash. */
function timesProblem(name: string, others: Shift[], next: ShiftTimes, nowMs: number): string | null {
  const inMs = Date.parse(next.clockIn);
  const outMs = next.clockOut ? Date.parse(next.clockOut) : null;
  if (inMs > nowMs + FUTURE_SLACK_MS) return "The clock-in time can't be later than now.";
  if (outMs !== null && outMs > nowMs + FUTURE_SLACK_MS) return "The clock-out time can't be later than now.";
  if (outMs !== null && outMs <= inMs) return "The clock-out time must be after the clock-in time.";
  if (outMs !== null && outMs - inMs > MAX_SHIFT_HOURS * 3_600_000) {
    return `A shift can't be longer than ${MAX_SHIFT_HOURS} hours. Check the dates.`;
  }
  const clash = liveShifts(others).find((other) => overlaps(next, other));
  if (clash) {
    const until = clash.clockOut ? formatDateTime(clash.clockOut) : "now (still clocked in)";
    return `This overlaps another shift of ${name}: ${formatDateTime(clash.clockIn)} to ${until}.`;
  }
  return null;
}

function reasonProblem(reason: string, what: string): string | null {
  if (reason.length < REASON_MIN) return `Type a reason for the ${what} (at least 3 letters).`;
  if (reason.length > REASON_MAX) return `Keep the reason under ${REASON_MAX} characters.`;
  return null;
}

/**
 * Why a manager can't add this time record, or null if they can. `others`
 * are the person's existing records. A clock-out is required: someone who is
 * still working clocks in on the Staff page, and the time is fixed here.
 */
export function addShiftProblem(
  name: string,
  others: Shift[],
  next: ShiftTimes,
  reason: string,
  nowMs: number,
): string | null {
  if (!next.clockOut) return "Enter the clock-out date and time.";
  return timesProblem(name, others, next, nowMs) ?? reasonProblem(reason, "new record");
}

/** Why a record can't be removed, or null if it can. */
export function removeShiftProblem(shift: Pick<Shift, "removed">, reason: string): string | null {
  if (shift.removed) return "This record was already removed.";
  return reasonProblem(reason, "removal");
}

/** Days the Staff page day strip shows at once */
// ---- Staff page day strip: a week, or the managers' picked range (2026-12-13)
// Default: the week (Sunday to Saturday) holding the chosen day; days after
// today show but can't be picked; ‹ › step a week (never past this week).
// When a manager picks a date range (?from / ?to in the address), the strip
// shows those days instead, at most STRIP_MAX_DAYS (the last ones).

export const STRIP_MAX_DAYS = 31;

/** The Sunday on or before `day` ("YYYY-MM-DD") */
export function sundayOf(day: string): string {
  return addDays(day, -new Date(`${day}T00:00:00Z`).getUTCDay());
}

/** A manager's range is "picked" only when the address has ?from or ?to */
export function rangePicked(rawFrom: unknown, rawTo: unknown): boolean {
  return isDay(rawFrom) || isDay(rawTo);
}

/** The download range's default: this week so far (Sunday to today) */
export const weekSoFar = (today: string) => ({ from: sundayOf(today), to: today });

export type DayStrip = {
  /** The chosen day (never after today) */
  day: string;
  /** Every day on the strip, oldest first (in week mode, some may be after today) */
  days: string[];
  /** Week mode: the Sunday to go to with ‹ and ›; null = no arrow. Range mode: both null */
  back: string | null;
  forward: string | null;
  /** Range mode: the range was longer than STRIP_MAX_DAYS, so only its last days show */
  cut: boolean;
};

/**
 * Staff page ?day=…&week=… (week mode) or the picked range → the strip.
 * `week` is the Sunday the strip starts on; bad or future values fall back
 * to the week of the chosen day.
 */
export function pickDayStrip(
  rawDay: unknown,
  rawWeek: unknown,
  today: string,
  range: { from: string; to: string } | null,
): DayStrip {
  const wanted = isDay(rawDay) && rawDay <= today ? rawDay : today;
  if (range) {
    const to = range.to > today ? today : range.to;
    let from = range.from > to ? to : range.from;
    let cut = false;
    if (daysBetweenIso(from, to) + 1 > STRIP_MAX_DAYS) {
      from = addDays(to, -(STRIP_MAX_DAYS - 1));
      cut = true;
    }
    const days = Array.from({ length: daysBetweenIso(from, to) + 1 }, (_, i) => addDays(from, i));
    const day = wanted >= from && wanted <= to ? wanted : to;
    return { day, days, back: null, forward: null, cut };
  }
  const thisWeek = sundayOf(today);
  const picked = isDay(rawDay) && rawDay <= today ? rawDay : null;
  // The week asked for (‹ ›), else the picked day's week, else this week
  let start = isDay(rawWeek) && sundayOf(rawWeek) <= thisWeek ? sundayOf(rawWeek) : sundayOf(wanted);
  // A picked day outside that week moves the strip to the picked day's week
  if (picked && (picked < start || picked > addDays(start, 6))) start = sundayOf(picked);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  // No day picked in this week: today in this week, else that week's Saturday
  const day =
    picked && picked >= start && picked <= addDays(start, 6) ? picked : start === thisWeek ? today : addDays(start, 6);
  const forward = addDays(start, 7) <= thisWeek ? addDays(start, 7) : null;
  return { day, days, back: addDays(start, -7), forward, cut: false };
}

function daysBetweenIso(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

const isDay = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
