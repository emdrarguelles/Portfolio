// Time clock — TEMPORARY STORE: data/timeclock.json (see lib/data/store.ts).
//
// Server only. One record per shift (clock in → clock out). Staff clock
// themselves in and out on the Staff page with their own PIN; managers fix
// wrong or missing times, add a record that was never clocked, or remove a
// wrong one on Staff → Time Records. Nothing is ever deleted: a removed
// record stays in the file (shown crossed out) and counts nowhere.
// Records clocked in on days of a CLOSED pay period (Payroll → Cut-off)
// can't be added, fixed or removed until a manager reopens that period.
import { clockInBranchProblem } from "@/lib/staff-rules";
import { randomBytes } from "node:crypto";
import { fromShopDateTimeInput, getShopToday, toShopDateTimeInput } from "@/lib/date";
import type { StaffMember, StaffRef } from "@/lib/staff-rules";
import {
  clockTimeLabel,
  correctionChanges,
  correctionProblem,
  addShiftProblem,
  dayWork,
  type DayWork,
  liveShifts,
  removeShiftProblem,
  isClockDirection,
  tidyReason,
  type ClockDirection,
  type Shift,
} from "@/lib/timeclock";
import { closedDayProblem } from "./payroll-file";
import { checkStaffPin, listActiveStaff } from "./staff";
import type { Branch } from "@/lib/branches";
import { dataFile, readJson, runExclusive, writeJson } from "./store";

const TIMECLOCK_FILE = dataFile("timeclock.json");

export const readShifts = () => readJson<Shift[]>(TIMECLOCK_FILE, []);

/** The Manila day an ISO time falls on */
const dayOf = (iso: string) => getShopToday(new Date(iso));

const openShiftOf = (shifts: Shift[], staffId: string) =>
  shifts.find((s) => s.staff.id === staffId && s.clockOut === null && !s.removed);

export type ClockStatus = {
  staff: StaffMember;
  /** ISO time of the open shift's clock-in; null = clocked out */
  clockedInSince: string | null;
  /**
   * The shift the card shows as Time In / Time Out: the open shift if they're
   * in (even from an earlier day), otherwise the latest shift clocked in or
   * out today (Manila). null = nothing today.
   */
  cardShift: { clockIn: string; clockOut: string | null } | null;
};

/** The shift a person's card shows; see ClockStatus.cardShift. */
export function cardShiftOf(shifts: Shift[], staffId: string, now: Date = new Date()): Shift | null {
  const open = openShiftOf(shifts, staffId);
  if (open) return open;
  const today = getShopToday(now);
  const isToday = (iso: string | null) => iso !== null && getShopToday(new Date(iso)) === today;
  return (
    liveShifts(shifts)
      .filter((s) => s.staff.id === staffId && (isToday(s.clockIn) || isToday(s.clockOut)))
      .sort((a, b) => b.clockIn.localeCompare(a.clockIn))[0] ?? null
  );
}

/** Every active staff member, A–Z, with whether they're clocked in now and today's times. */
export async function listClockStatus(now: Date = new Date()): Promise<ClockStatus[]> {
  const [staff, shifts] = await Promise.all([listActiveStaff(), readShifts()]);
  return staff.map((person) => {
    const shown = cardShiftOf(shifts, person.id, now);
    return {
      staff: person,
      clockedInSince: openShiftOf(shifts, person.id)?.clockIn ?? null,
      cardShift: shown && { clockIn: shown.clockIn, clockOut: shown.clockOut },
    };
  });
}

export type ClockResult =
  | { ok: true; direction: ClockDirection; at: string; staff: StaffMember }
  | { ok: false; error: string };

function wrongDirection(direction: ClockDirection, name: string, open: Shift | undefined, now: Date): string | null {
  if (direction === "in" && open) {
    return `${name} is already clocked in (since ${clockTimeLabel(open.clockIn, now)}). Tap their card again to clock out.`;
  }
  if (direction === "out" && !open) return `${name} isn't clocked in. Tap their card again to clock in.`;
  return null;
}

/**
 * Clock one person in or out with their own PIN. `direction` is what the
 * card offered; if it no longer matches (e.g. a double tap, or another
 * tablet), nothing changes and no PIN try is used up.
 */
export async function clockInOut(
  staffId: unknown,
  direction: unknown,
  pin: unknown,
  /** This tablet's branch (saved on a clock-in) */
  branch: Pick<Branch, "id" | "name">,
  now: Date = new Date(),
  /** Branch names for the "works at" message */
  branchName: (id: number) => string = (id) => `branch ${id}`,
): Promise<ClockResult> {
  if (typeof staffId !== "string" || !isClockDirection(direction)) return { ok: false, error: "Tap your card and try again." };

  // Checked before the PIN, so a stale card doesn't cost a PIN try…
  const before = await readShifts();
  const person = (await listActiveStaff()).find((s) => s.id === staffId);
  if (!person) return { ok: false, error: "Tap your card and try again." };
  const early = wrongDirection(direction, person.name, openShiftOf(before, staffId), now);
  if (early) return { ok: false, error: early };
  // Clocking in only at their home branch (clocking out works anywhere, so nobody stays stuck clocked in)
  if (direction === "in") {
    const away = clockInBranchProblem(person, branch.id, branchName);
    if (away) return { ok: false, error: away };
  }

  // (checkStaffPin queues itself; it must not run inside another queued task)
  const check = await checkStaffPin(staffId, pin, now.getTime());
  if (!check.ok) return check;

  // …and again inside the queue, in case something changed in between
  return runExclusive<ClockResult>(async () => {
    const shifts = await readShifts();
    const open = openShiftOf(shifts, staffId);
    const problem = wrongDirection(direction, check.staff.name, open, now);
    if (problem) return { ok: false, error: problem };

    const at = now.toISOString();
    const updated = shifts.slice();
    if (direction === "in") {
      updated.push({
        id: randomBytes(8).toString("hex"),
        staff: { id: check.staff.id, name: check.staff.name },
        branchId: branch.id,
        branchName: branch.name,
        clockIn: at,
        clockOut: null,
        edits: [],
      });
    } else {
      const index = updated.findIndex((s) => s.id === open!.id);
      updated[index] = { ...open!, clockOut: at };
    }
    await writeJson(TIMECLOCK_FILE, updated);
    return { ok: true, direction, at, staff: check.staff };
  });
}

/**
 * For Time Records: shifts clocked in on the chosen days (Manila), plus every
 * shift still open from any day, so a forgotten clock-out is never hidden.
 * Newest first.
 */
export async function listShiftsForRecords(from: string, to: string): Promise<Shift[]> {
  return (await readShifts())
    .filter((s) => {
      const day = getShopToday(new Date(s.clockIn));
      return (day >= from && day <= to) || (s.clockOut === null && !s.removed);
    })
    .sort((a, b) => b.clockIn.localeCompare(a.clockIn));
}

export type CorrectionResult = { ok: true; shift: Shift } | { ok: false; error: string };

/**
 * A manager's fix. `clockIn` / `clockOut` come from datetime inputs
 * ("2026-12-03T08:30", Manila time); an empty clockOut leaves an open shift open.
 */
export function correctShift(
  shiftId: unknown,
  rawClockIn: unknown,
  rawClockOut: unknown,
  rawReason: unknown,
  by: StaffRef,
  now: Date = new Date(),
): Promise<CorrectionResult> {
  return runExclusive<CorrectionResult>(async () => {
    const shifts = await readShifts();
    const index = shifts.findIndex((s) => s.id === shiftId);
    if (index === -1) return { ok: false, error: "That shift was not found. Reload the page." };
    const shift = shifts[index];

    // The form shows times to the minute, but clock in/out saved the exact
    // second. A time left as the form showed it keeps its saved value, so
    // only the times the manager actually edited count as changed.
    const keepIfUntouched = (raw: unknown, saved: string | null) =>
      saved !== null && raw === toShopDateTimeInput(saved) ? saved : null;

    const clockIn = keepIfUntouched(rawClockIn, shift.clockIn) ?? fromShopDateTimeInput(rawClockIn);
    if (!clockIn) return { ok: false, error: "Enter the clock-in date and time." };
    const outBlank = rawClockOut === "" || rawClockOut === null || rawClockOut === undefined;
    const clockOut = outBlank
      ? null
      : (keepIfUntouched(rawClockOut, shift.clockOut) ?? fromShopDateTimeInput(rawClockOut));
    if (!outBlank && !clockOut) return { ok: false, error: "Enter the clock-out date and time." };

    const next = { clockIn, clockOut };
    const reason = tidyReason(rawReason);
    const others = shifts.filter((s) => s.staff.id === shift.staff.id && s.id !== shift.id);
    const problem = correctionProblem(shift, others, next, reason, now.getTime());
    if (problem) return { ok: false, error: problem };

    const fixed: Shift = {
      ...shift,
      clockIn,
      clockOut: clockOut ?? shift.clockOut,
      edits: [...shift.edits, { at: now.toISOString(), by, reason, changes: correctionChanges(shift, next) }],
    };
    const locked = await closedDayProblem([dayOf(shift.clockIn), dayOf(clockIn)]);
    if (locked) return { ok: false, error: locked };

    const updated = shifts.slice();
    updated[index] = fixed;
    await writeJson(TIMECLOCK_FILE, updated);
    return { ok: true, shift: fixed };
  });
}

/** "2026-12-03T08:30" (Manila) → ISO, or null if blank / not a date. */
const fromInput = (raw: unknown) => (raw === "" || raw == null ? null : fromShopDateTimeInput(raw));

/**
 * A manager adds a time record that was never clocked (e.g. the tablet was
 * off). Times come from datetime inputs (Manila); both are required.
 */
export async function addShift(
  staffId: unknown,
  rawClockIn: unknown,
  rawClockOut: unknown,
  rawReason: unknown,
  by: StaffRef,
  /** The tablet's branch the manager adds it on */
  branch: Pick<Branch, "id" | "name">,
  now: Date = new Date(),
): Promise<CorrectionResult> {
  const person = (await listActiveStaff()).find((s) => s.id === staffId);
  if (!person) return { ok: false, error: "Pick who the record is for." };
  const clockIn = fromInput(rawClockIn);
  if (!clockIn) return { ok: false, error: "Enter the clock-in date and time." };
  const clockOut = fromInput(rawClockOut);
  const reason = tidyReason(rawReason);

  return runExclusive<CorrectionResult>(async () => {
    const shifts = await readShifts();
    const mine = shifts.filter((s) => s.staff.id === person.id);
    const problem = addShiftProblem(person.name, mine, { clockIn, clockOut }, reason, now.getTime());
    if (problem) return { ok: false, error: problem };
    const locked = await closedDayProblem([dayOf(clockIn)]);
    if (locked) return { ok: false, error: locked };
    const shift: Shift = {
      id: randomBytes(8).toString("hex"),
      staff: { id: person.id, name: person.name },
      branchId: branch.id,
      branchName: branch.name,
      clockIn,
      clockOut,
      edits: [],
      added: { at: now.toISOString(), by, reason },
    };
    await writeJson(TIMECLOCK_FILE, [...shifts, shift]);
    return { ok: true, shift };
  });
}

/**
 * A manager removes a wrong record. It stays in the file with who, when and
 * why, and stops counting everywhere. A removed open shift means that person
 * is clocked out.
 */
export function removeShift(shiftId: unknown, rawReason: unknown, by: StaffRef, now: Date = new Date()): Promise<CorrectionResult> {
  return runExclusive<CorrectionResult>(async () => {
    const shifts = await readShifts();
    const index = shifts.findIndex((s) => s.id === shiftId);
    if (index === -1) return { ok: false, error: "That record was not found. Reload the page." };
    const reason = tidyReason(rawReason);
    const problem = removeShiftProblem(shifts[index], reason);
    if (problem) return { ok: false, error: problem };
    const locked = await closedDayProblem([dayOf(shifts[index].clockIn)]);
    if (locked) return { ok: false, error: locked };
    const removed: Shift = { ...shifts[index], removed: { at: now.toISOString(), by, reason } };
    const updated = shifts.slice();
    updated[index] = removed;
    await writeJson(TIMECLOCK_FILE, updated);
    return { ok: true, shift: removed };
  });
}

export type DayCard = { staff: StaffMember; work: DayWork };

/** Staff page, a past or present day: every active staff member's work that day. */
export async function listDayWork(day: string, now: Date = new Date()): Promise<DayCard[]> {
  const [staff, shifts] = await Promise.all([listActiveStaff(), readShifts()]);
  return staff.map((person) => ({ staff: person, work: dayWork(shifts, person.id, day, now.getTime()) }));
}
