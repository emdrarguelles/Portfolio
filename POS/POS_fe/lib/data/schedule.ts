// Schedules and holidays — TEMPORARY STORE: data/schedules.json and
// data/holidays.json (see lib/data/store.ts). Server only. Managers change
// them on Staff → Schedules (the actions check the role). Rules and lookups:
// lib/schedule.ts.
import { randomBytes } from "node:crypto";
import { isValidDateString } from "@/lib/date";
import {
  checkDayPlan,
  checkHoliday,
  checkUsualWeek,
  NOTE_MAX,
  type DayChange,
  type Holiday,
  type UsualWeek,
} from "@/lib/schedule";
import type { StaffRef } from "@/lib/staff-rules";
import { getStaff } from "./staff";
import { dataFile, readJson, runExclusive, writeJson } from "./store";

type SchedulesFile = { weeks: UsualWeek[]; changes: DayChange[] };

const SCHEDULES_FILE = dataFile("schedules.json");
const HOLIDAYS_FILE = dataFile("holidays.json");

export const readSchedules = () => readJson<SchedulesFile>(SCHEDULES_FILE, { weeks: [], changes: [] });
export const readHolidays = () => readJson<Holiday[]>(HOLIDAYS_FILE, []);

export type ScheduleResult = { ok: true } | { ok: false; error: string };

/** Save one person's usual week (7 days, index 0 = Sunday). */
export async function saveUsualWeek(staffId: unknown, rawDays: unknown, by: StaffRef, now: Date = new Date()): Promise<ScheduleResult> {
  if (typeof staffId !== "string" || !(await getStaff(staffId))) return { ok: false, error: "That staff member was not found." };
  const checked = checkUsualWeek(rawDays);
  if (!checked.ok) return checked;
  return runExclusive<ScheduleResult>(async () => {
    const file = await readSchedules();
    const week: UsualWeek = { staffId, days: checked.days, updatedAt: now.toISOString(), updatedBy: by };
    const weeks = [...file.weeks.filter((w) => w.staffId !== staffId), week];
    await writeJson(SCHEDULES_FILE, { ...file, weeks });
    return { ok: true };
  });
}

/**
 * Change one date for one person: a start time, or a rest day. Replaces an
 * earlier change for the same person and date.
 */
export async function setDayChange(
  staffId: unknown,
  date: unknown,
  rawPlan: unknown,
  rawNote: unknown,
  by: StaffRef,
  now: Date = new Date(),
): Promise<ScheduleResult> {
  if (typeof staffId !== "string" || !(await getStaff(staffId))) return { ok: false, error: "Pick the staff member." };
  if (!isValidDateString(date)) return { ok: false, error: "Pick the date to change." };
  const checked = checkDayPlan(rawPlan);
  if (!checked.ok) return checked;
  if (!checked.plan) return { ok: false, error: "Enter a start time, or mark the day as a rest day." };
  const note = typeof rawNote === "string" ? rawNote.trim().replace(/\s+/g, " ") : "";
  if (note.length > NOTE_MAX) return { ok: false, error: `Keep the note under ${NOTE_MAX} characters.` };
  const plan = checked.plan;
  return runExclusive<ScheduleResult>(async () => {
    const file = await readSchedules();
    const change: DayChange = { id: randomBytes(6).toString("hex"), staffId, date, plan, note, at: now.toISOString(), by };
    const changes = [...file.changes.filter((c) => !(c.staffId === staffId && c.date === date)), change];
    await writeJson(SCHEDULES_FILE, { ...file, changes });
    return { ok: true };
  });
}

/** Undo a changed date (the usual week applies again). */
export function removeDayChange(id: unknown): Promise<ScheduleResult> {
  return runExclusive<ScheduleResult>(async () => {
    const file = await readSchedules();
    if (!file.changes.some((c) => c.id === id)) return { ok: false, error: "That change was not found. Reload the page." };
    await writeJson(SCHEDULES_FILE, { ...file, changes: file.changes.filter((c) => c.id !== id) });
    return { ok: true };
  });
}

/** Add a holiday. One per date: adding a date that's already listed is refused. */
export function addHoliday(date: unknown, name: unknown, type: unknown, by: StaffRef, now: Date = new Date()): Promise<ScheduleResult> {
  return runExclusive<ScheduleResult>(async () => {
    const checked = checkHoliday(date, name, type);
    if (!checked.ok) return checked;
    const holidays = await readHolidays();
    const same = holidays.find((h) => h.date === checked.date);
    if (same) return { ok: false, error: `${checked.date} is already listed as ${same.name}. Remove it first to change it.` };
    const holiday: Holiday = { date: checked.date, name: checked.name, type: checked.type, at: now.toISOString(), by };
    await writeJson(HOLIDAYS_FILE, [...holidays, holiday].sort((a, b) => a.date.localeCompare(b.date)));
    return { ok: true };
  });
}

export function removeHoliday(date: unknown): Promise<ScheduleResult> {
  return runExclusive<ScheduleResult>(async () => {
    const holidays = await readHolidays();
    if (!holidays.some((h) => h.date === date)) return { ok: false, error: "That holiday was not found. Reload the page." };
    await writeJson(HOLIDAYS_FILE, holidays.filter((h) => h.date !== date));
    return { ok: true };
  });
}

export type AddHolidaysResult =
  | { ok: true; added: number; skipped: string[] }
  | { ok: false; error: string };

/**
 * Add many holidays at once (Paste holidays → Add). Every row is checked
 * first; if any is wrong, nothing is added. Dates already listed are
 * skipped (never doubled) and named in `skipped`.
 */
export function addHolidays(rows: unknown, by: StaffRef, now: Date = new Date()): Promise<AddHolidaysResult> {
  return runExclusive<AddHolidaysResult>(async () => {
    if (!Array.isArray(rows) || rows.length === 0) return { ok: false, error: "Tick at least one holiday to add." };
    if (rows.length > 100) return { ok: false, error: "Add at most 100 holidays at a time." };
    const checked: Holiday[] = [];
    for (const raw of rows) {
      const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
      const c = checkHoliday(r.date, r.name, r.type);
      if (!c.ok) return { ok: false, error: `${typeof r.date === "string" ? r.date : "A row"}: ${c.error}` };
      checked.push({ date: c.date, name: c.name, type: c.type, at: now.toISOString(), by });
    }
    const holidays = await readHolidays();
    const listed = new Set(holidays.map((h) => h.date));
    const skipped: string[] = [];
    const toAdd: Holiday[] = [];
    for (const h of checked) {
      if (listed.has(h.date)) skipped.push(h.date);
      else {
        listed.add(h.date);
        toAdd.push(h);
      }
    }
    await writeJson(HOLIDAYS_FILE, [...holidays, ...toAdd].sort((a, b) => a.date.localeCompare(b.date)));
    return { ok: true, added: toAdd.length, skipped };
  });
}
