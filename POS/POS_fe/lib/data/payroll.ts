// Payroll → Cut-off (server only): reads what the rules in lib/payroll.ts
// need, and saves a manager's marks (approved OT, Absent / Leave) and
// closing / reopening a cut-off. data/payroll.json (lib/data/payroll-file.ts).
// Closing also saves each person's pay info (P5b) and typed payslip amounts
// (P5c), so a closed cut-off's payslips never change; and (2026-12-04) its
// pay date and cut-offs a month. Cut-off dates come from the setting
// (lib/data/cutoff-settings.ts).
import { addDays, getShopToday } from "@/lib/date";
import {
  activeClosure,
  approveOtProblem,
  closeProblem,
  closedCutoffOn,
  markProblem,
  payrollDays,
  REOPEN_REASON_MAX,
  REOPEN_REASON_MIN,
  summarizeDays,
  type ClosedCutoff,
  type Cutoff,
  type CutoffPerson,
  type DayMark,
  type PayrollInputs,
} from "@/lib/payroll";
import { cutoffFor } from "@/lib/cutoff-settings";
import type { PayFields } from "@/lib/pay-info";
import { checkExtraAmount, EXTRA_LABEL, NO_EXTRAS, payslipNumbers, type PayExtras } from "@/lib/payslip";
import { hasHomeBranch, type StaffRef } from "@/lib/staff-rules";
import { liveShifts, tidyReason } from "@/lib/timeclock";
import { readCutoffRules } from "./cutoff-settings";
import { readPayInfo } from "./pay-info";
import { PAYROLL_FILE, readPayroll, type PayrollFile } from "./payroll-file";
import { readHolidays, readSchedules } from "./schedule";
import { listStaff } from "./staff";
import { runExclusive, writeJson } from "./store";
import { readShifts } from "./timeclock";

export type { CutoffPerson } from "@/lib/payroll";

export type CutoffView = {
  people: CutoffPerson[];
  /** Set when this cut-off is closed: `people` is then the saved copy */
  closed: ClosedCutoff | null;
  /** Pay info per staff id: the copy saved at closing, else the current one */
  pay: Record<string, PayFields>;
  /** true = `pay` is the copy saved when the cut-off was closed */
  paySaved: boolean;
  /** Typed payslip amounts per staff id (closed: the saved copy); missing = none */
  extras: Record<string, PayExtras>;
};

/** Typed payslip amounts for one cut-off, per staff id (live file) */
function liveExtras(payroll: PayrollFile, from: string): Record<string, PayExtras> {
  return Object.fromEntries(
    (payroll.extras ?? [])
      .filter((e) => e.from === from)
      .map(({ staffId, allowance, incentives, miscEarning, miscDeduction }) => [
        staffId,
        { allowance, incentives, miscEarning, miscDeduction },
      ]),
  );
}

/** Current pay info per staff id (fields only, no history) */
async function currentPay(): Promise<Record<string, PayFields>> {
  return Object.fromEntries(
    (await readPayInfo()).map(({ staffId, fullName, position, monthlyRate, sss, philhealth, pagibig }) => [
      staffId,
      { fullName, position, monthlyRate, sss, philhealth, pagibig },
    ]),
  );
}

async function readInputs(): Promise<PayrollInputs> {
  const [shifts, schedules, holidays, payroll] = await Promise.all([
    readShifts(),
    readSchedules(),
    readHolidays(),
    readPayroll(),
  ]);
  return {
    shifts: liveShifts(shifts),
    weeks: schedules.weeks,
    changes: schedules.changes,
    holidays,
    marks: payroll.marks,
  };
}

/**
 * Live numbers for everyone active, plus anyone deactivated who still
 * clocked in during the cut-off. A–Z.
 */
async function livePeople(cutoff: Cutoff, nowMs: number, inputs?: PayrollInputs): Promise<CutoffPerson[]> {
  const [staff, data] = await Promise.all([listStaff(), inputs ?? readInputs()]);
  const workedHere = new Set(
    data.shifts
      .filter((s) => {
        const day = getShopToday(new Date(s.clockIn));
        return day >= cutoff.from && day <= cutoff.to;
      })
      .map((s) => s.staff.id),
  );
  return staff
    .filter((p) => p.active || workedHere.has(p.id))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((p) => {
      const days = payrollDays(p.id, cutoff, data, nowMs);
      return { id: p.id, name: p.name, active: p.active, days, summary: summarizeDays(days) };
    });
}

/** The Cut-off page: the saved copy if closed, otherwise live numbers. */
export async function loadCutoff(cutoff: Cutoff, now: Date = new Date()): Promise<CutoffView> {
  const payroll = await readPayroll();
  const closed = activeClosure(payroll.closures, cutoff.from);
  if (closed) {
    return {
      people: closed.people,
      closed,
      pay: closed.pay ?? (await currentPay()),
      paySaved: closed.pay !== undefined,
      // Closed before P5c: amounts typed meanwhile still show
      extras: closed.extras ?? liveExtras(payroll, cutoff.from),
    };
  }
  return {
    people: await livePeople(cutoff, now.getTime()),
    closed: null,
    pay: await currentPay(),
    paySaved: false,
    extras: liveExtras(payroll, cutoff.from),
  };
}

export type PayrollSaveResult = { ok: true; message: string } | { ok: false; error: string };

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** The live day for (staffId, date), checked against closing. */
async function liveDay(staffId: unknown, date: unknown, nowMs: number) {
  if (typeof staffId !== "string" || !isDate(date)) return { error: "Reload the page and try again." } as const;
  const cutoff = cutoffFor(date, await readCutoffRules());
  const payroll = await readPayroll();
  if (activeClosure(payroll.closures, cutoff.from) || closedCutoffOn(payroll.closures, date)) {
    return { error: "This cut-off is closed. Reopen it to change anything." } as const;
  }
  const inputs = await readInputs();
  const person = (await livePeople(cutoff, nowMs, inputs)).find((p) => p.id === staffId);
  const day = person?.days.find((d) => d.date === date);
  return { person, day, payroll } as const;
}

function upsertMark(marks: DayMark[], staffId: string, date: string, change: (m: DayMark) => DayMark): DayMark[] {
  const index = marks.findIndex((m) => m.staffId === staffId && m.date === date);
  const next = change(index === -1 ? { staffId, date } : marks[index]);
  const updated = marks.slice();
  if (index === -1) updated.push(next);
  else updated[index] = next;
  return updated;
}

/** A manager approves OT for one day (whole hours, 0 to the suggested amount). */
export function approveOt(staffId: unknown, date: unknown, hours: unknown, by: StaffRef, now: Date = new Date()): Promise<PayrollSaveResult> {
  return runExclusive<PayrollSaveResult>(async () => {
    const found = await liveDay(staffId, date, now.getTime());
    if ("error" in found) return { ok: false, error: found.error! };
    const problem = approveOtProblem(found.day, hours);
    if (problem) return { ok: false, error: problem };
    const marks = upsertMark(found.payroll.marks, staffId as string, date as string, (m) => ({
      ...m,
      ot: { hours: hours as number, at: now.toISOString(), by },
    }));
    await writeJson(PAYROLL_FILE, { ...found.payroll, marks });
    return { ok: true, message: `${found.person!.name}: ${hours} hour${hours === 1 ? "" : "s"} of overtime approved.` };
  });
}

/** A manager marks a "Not marked" day Absent or Leave (null = clear the mark). */
export function markDay(staffId: unknown, date: unknown, value: unknown, by: StaffRef, now: Date = new Date()): Promise<PayrollSaveResult> {
  return runExclusive<PayrollSaveResult>(async () => {
    const found = await liveDay(staffId, date, now.getTime());
    if ("error" in found) return { ok: false, error: found.error! };
    const problem = markProblem(found.day, value);
    if (problem) return { ok: false, error: problem };
    const marks = upsertMark(found.payroll.marks, staffId as string, date as string, (m) => {
      const { mark: _old, ...rest } = m;
      return value === null ? rest : { ...rest, mark: { value: value as "absent" | "leave", at: now.toISOString(), by } };
    });
    await writeJson(PAYROLL_FILE, { ...found.payroll, marks });
    const name = found.person!.name;
    return { ok: true, message: value === null ? `${name}: mark cleared.` : `${name}: marked ${value === "absent" ? "Absent" : "On Leave"}.` };
  });
}

/** Close a cut-off: saves a copy of everyone's days and totals. */
export function closeCutoff(from: unknown, by: StaffRef, now: Date = new Date()): Promise<PayrollSaveResult> {
  return runExclusive<PayrollSaveResult>(async () => {
    if (!isDate(from)) return { ok: false, error: "Reload the page and try again." };
    const cutoff = cutoffFor(from, await readCutoffRules());
    if (cutoff.from !== from) return { ok: false, error: "Reload the page and try again." };
    const payroll = await readPayroll();
    if (activeClosure(payroll.closures, from)) return { ok: false, error: "This cut-off is already closed." };
    const people = await livePeople(cutoff, now.getTime());
    const problem = closeProblem(cutoff, getShopToday(now), people);
    if (problem) return { ok: false, error: problem };
    const current = await currentPay();
    const pay = Object.fromEntries(people.filter((p) => current[p.id]).map((p) => [p.id, current[p.id]]));
    const typed = liveExtras(payroll, cutoff.from);
    const extras = Object.fromEntries(people.filter((p) => typed[p.id]).map((p) => [p.id, typed[p.id]]));
    const closure: ClosedCutoff = {
      from: cutoff.from,
      to: cutoff.to,
      closed: { at: now.toISOString(), by },
      people,
      pay,
      extras,
      payDate: cutoff.payDate,
      perMonth: cutoff.perMonth,
    };
    await writeJson(PAYROLL_FILE, { ...payroll, closures: [...payroll.closures, closure] });
    return { ok: true, message: "Cut-off closed. Its numbers are saved and can't change until it is reopened." };
  });
}

/**
 * A manager types one payslip amount (Allowance, Incentives, Misc. earnings
 * or Misc. deduction) for one person and cut-off. Only while it is open,
 * only for someone in that cut-off; "" saves 0.
 */
export function saveExtra(
  staffId: unknown,
  from: unknown,
  field: unknown,
  raw: unknown,
  by: StaffRef,
  now: Date = new Date(),
): Promise<PayrollSaveResult> {
  return runExclusive<PayrollSaveResult>(async () => {
    if (typeof staffId !== "string" || !isDate(from)) return { ok: false, error: "Reload the page and try again." };
    const cutoff = cutoffFor(from, await readCutoffRules());
    if (cutoff.from !== from) return { ok: false, error: "Reload the page and try again." };
    const checked = checkExtraAmount(field, raw);
    if (!checked.ok) return checked;
    const payroll = await readPayroll();
    if (activeClosure(payroll.closures, from)) {
      return { ok: false, error: "This cut-off is closed. Reopen it to change anything." };
    }
    const person = (await livePeople(cutoff, now.getTime())).find((p) => p.id === staffId);
    if (!person) return { ok: false, error: "Reload the page and try again." };
    const rows = payroll.extras ?? [];
    const index = rows.findIndex((e) => e.staffId === staffId && e.from === from);
    const before = index === -1 ? { ...NO_EXTRAS, staffId, from } : rows[index];
    const next = { ...before, [checked.field]: checked.amount, at: now.toISOString(), by };
    const extras = rows.slice();
    if (index === -1) extras.push(next);
    else extras[index] = next;
    await writeJson(PAYROLL_FILE, { ...payroll, extras });
    return { ok: true, message: `${person.name}: ${EXTRA_LABEL[checked.field]} saved.` };
  });
}

/** Reopen a closed cut-off, with a reason (kept). Live numbers show again. */
export function reopenCutoff(from: unknown, rawReason: unknown, by: StaffRef, now: Date = new Date()): Promise<PayrollSaveResult> {
  return runExclusive<PayrollSaveResult>(async () => {
    if (!isDate(from)) return { ok: false, error: "Reload the page and try again." };
    const payroll = await readPayroll();
    const closed = activeClosure(payroll.closures, from);
    if (!closed) return { ok: false, error: "This cut-off isn't closed." };
    const reason = tidyReason(rawReason);
    if (reason.length < REOPEN_REASON_MIN) return { ok: false, error: "Type a reason for reopening (at least 3 letters)." };
    if (reason.length > REOPEN_REASON_MAX) return { ok: false, error: `Keep the reason under ${REOPEN_REASON_MAX} characters.` };
    const closures = payroll.closures.map((c) =>
      c === closed ? { ...c, reopened: { at: now.toISOString(), by, reason } } : c,
    );
    await writeJson(PAYROLL_FILE, { ...payroll, closures });
    return { ok: true, message: "Cut-off reopened. The numbers below are live again." };
  });
}

/** Every close / reopen of one cut-off, oldest first (for the history line). */
export async function closureHistory(from: string): Promise<ClosedCutoff[]> {
  return (await readPayroll()).closures
    .filter((c) => c.from === from)
    .sort((a, b) => a.closed.at.localeCompare(b.closed.at));
}

/**
 * Reports → P&L: everyone paid by a closed cut-off whose pay date is in
 * these days (its saved pay date; older closings: worked out from the
 * setting), with their total earnings as on their payslip and their home
 * branch now. `open`: cut-offs paid in these days that aren't closed (not
 * counted).
 */
export async function salariesPaidBetween(
  from: string,
  to: string,
): Promise<{ pay: { staffId: string; amount: number; homeBranchId: number | null }[]; open: number }> {
  const [payroll, rules, staff, current] = await Promise.all([readPayroll(), readCutoffRules(), listStaff(), currentPay()]);
  const home = new Map(staff.map((p) => [p.id, hasHomeBranch(p.role) ? p.homeBranchId : null]));

  // Every cut-off paid in the dates: walk the cut-offs from well before `from`
  const periods: { from: string; payDate: string }[] = [];
  for (let c = cutoffFor(addDays(from, -70), rules); c.from <= to; c = cutoffFor(addDays(c.to, 1), rules)) {
    periods.push({ from: c.from, payDate: c.payDate });
  }

  const pay: { staffId: string; amount: number; homeBranchId: number | null }[] = [];
  let open = 0;
  for (const period of periods) {
    const closed = activeClosure(payroll.closures, period.from);
    const payDate = closed?.payDate ?? period.payDate;
    if (payDate < from || payDate > to) continue;
    if (!closed) {
      open += 1;
      continue;
    }
    const fields = closed.pay ?? current;
    const extras = closed.extras ?? liveExtras(payroll, closed.from);
    for (const person of closed.people) {
      const f = fields[person.id];
      if (!f) continue;
      const n = payslipNumbers(person.days, f, extras[person.id] ?? NO_EXTRAS, closed.perMonth ?? 2);
      pay.push({ staffId: person.id, amount: n.totalEarnings, homeBranchId: home.get(person.id) ?? null });
    }
  }
  return { pay, open };
}
