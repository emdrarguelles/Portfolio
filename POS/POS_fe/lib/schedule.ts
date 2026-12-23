// Work schedules and holidays: rules the browser can use too (no file
// access). The server checks everything again (lib/data/schedule.ts).
//
// - Each staff member has a USUAL WEEK: for each weekday, a start time
//   ("06:30") or a rest day. Not set = unknown (the payroll view asks).
// - A manager can CHANGE A SINGLE DATE for one person (cover a shift, swap a
//   rest day, move the start): that date's change wins over the usual week.
// - HOLIDAYS: a list of dates, each Regular or Special (the government
//   announces them each year).
// Used by Payroll (P3): Rest Day comes from the schedule, late minutes from
// the start time, OT kind from the holiday type.
import { addDays, isValidDateString } from "./date";
import type { StaffRef } from "./staff-rules";

/** 0 = Sunday … 6 = Saturday (like Date.getUTCDay) */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const WEEKDAYS: { day: Weekday; short: string; long: string }[] = [
  { day: 1, short: "Mon", long: "Monday" },
  { day: 2, short: "Tue", long: "Tuesday" },
  { day: 3, short: "Wed", long: "Wednesday" },
  { day: 4, short: "Thu", long: "Thursday" },
  { day: 5, short: "Fri", long: "Friday" },
  { day: 6, short: "Sat", long: "Saturday" },
  { day: 0, short: "Sun", long: "Sunday" },
];

/** One day's plan: works from a start time, or rest day. null = not set. */
export type DayPlan = { start: string } | { rest: true } | null;

export type UsualWeek = {
  staffId: string;
  /** Index 0 = Sunday … 6 = Saturday */
  days: DayPlan[];
  updatedAt: string;
  updatedBy: StaffRef;
};

/** One date changed for one person (wins over the usual week). */
export type DayChange = {
  id: string;
  staffId: string;
  /** "YYYY-MM-DD" (Manila) */
  date: string;
  plan: { start: string } | { rest: true };
  note: string;
  at: string;
  by: StaffRef;
};

export type HolidayType = "regular" | "special";
export const HOLIDAY_LABEL: Record<HolidayType, string> = { regular: "Regular holiday", special: "Special holiday" };

export type Holiday = {
  date: string;
  name: string;
  type: HolidayType;
  at: string;
  by: StaffRef;
};

export const NOTE_MAX = 80;
export const HOLIDAY_NAME_MAX = 60;

// ---------- Times ----------

/** "06:30" / "6:30" (24-hour) → "06:30"; null if not a real time */
export function tidyTime(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${m[2]}`;
}

/** "06:30" → "6:30 AM", "13:05" → "1:05 PM" */
export function formatTimeOfDay(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const suffix = h < 12 ? "AM" : "PM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** "YYYY-MM-DD" → 0 (Sunday) … 6 (Saturday) */
export function weekdayOf(date: string): Weekday {
  return new Date(`${date}T00:00:00Z`).getUTCDay() as Weekday;
}

// ---------- Checks ----------

/** A day plan from the browser: { start: "06:30" }, { rest: true } or null */
export function checkDayPlan(raw: unknown): { ok: true; plan: DayPlan } | { ok: false; error: string } {
  if (raw === null || raw === undefined) return { ok: true, plan: null };
  if (typeof raw !== "object") return { ok: false, error: "A day could not be read." };
  const r = raw as Record<string, unknown>;
  if (r.rest === true) return { ok: true, plan: { rest: true } };
  const start = tidyTime(r.start);
  if (!start) return { ok: false, error: "Enter a start time like 6:30, or mark the day as a rest day." };
  return { ok: true, plan: { start } };
}

/** The usual week: exactly 7 days (index 0 = Sunday) */
export function checkUsualWeek(raw: unknown): { ok: true; days: DayPlan[] } | { ok: false; error: string } {
  if (!Array.isArray(raw) || raw.length !== 7)
    return { ok: false, error: "The week could not be read. Please try again." };
  const days: DayPlan[] = [];
  for (let i = 0; i < 7; i++) {
    const checked = checkDayPlan(raw[i]);
    if (!checked.ok) {
      const name = WEEKDAYS.find((w) => w.day === i)!.long;
      return { ok: false, error: `${name}: ${checked.error}` };
    }
    days.push(checked.plan);
  }
  return { ok: true, days };
}

export function checkHoliday(
  date: unknown,
  name: unknown,
  type: unknown,
): { ok: true; date: string; name: string; type: HolidayType } | { ok: false; error: string } {
  if (!isValidDateString(date)) return { ok: false, error: "Pick the holiday's date." };
  const n = typeof name === "string" ? name.trim().replace(/\s+/g, " ") : "";
  if (n.length < 2) return { ok: false, error: "Enter the holiday's name, e.g. Bonifacio Day." };
  if (n.length > HOLIDAY_NAME_MAX) return { ok: false, error: `Keep the name under ${HOLIDAY_NAME_MAX} characters.` };
  if (type !== "regular" && type !== "special") return { ok: false, error: "Choose Regular or Special." };
  return { ok: true, date, name: n, type };
}

// ---------- Pasting holidays (e.g. from officeholidays.com) ----------
//
// The manager opens the holiday page themselves, copies its table and pastes
// it (the POS never fetches the site: its terms forbid automated
// collection). Rows look like:
//   Thursday <tab> Jan 01 <tab> New Year's Day <tab> National Holiday <tab> Regular holiday
// Copying may also put each cell on its own line; both are read. The page's
// dates have no year, so the manager picks it.

export type PastedHoliday = {
  date: string;
  name: string;
  /** From the comment; null = the page doesn't say (manager picks) */
  type: HolidayType | null;
  /** Not a day off ("Special Working day", "Not a public holiday"): unticked by default */
  notDayOff: boolean;
  /** The page's own words, shown in the preview */
  note: string;
};

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** "Jan 01" / "January 1" / "1 Jan" + year → "2026-01-01", or null */
function pastedDate(text: string, year: number): string | null {
  const t = text.trim().toLowerCase().replace(/[.,]/g, "");
  let m = /^([a-z]{3,9})\s+(\d{1,2})$/.exec(t);
  let month: string | undefined;
  let day: string | undefined;
  if (m) [, month, day] = m;
  else if ((m = /^(\d{1,2})\s+([a-z]{3,9})$/.exec(t))) [, day, month] = m;
  if (!month || !day) return null;
  const index = MONTHS.indexOf(month.slice(0, 3));
  if (index < 0) return null;
  const date = `${year}-${String(index + 1).padStart(2, "0")}-${day.padStart(2, "0")}`;
  return isValidDateString(date) ? date : null;
}

/** Regular / Special from the page's Type + Comments words */
function pastedType(words: string): { type: HolidayType | null; notDayOff: boolean } {
  const w = words.toLowerCase();
  if (w.includes("special working") || w.includes("not a public holiday")) return { type: null, notDayOff: true };
  if (w.includes("regular")) return { type: "regular", notDayOff: false };
  if (w.includes("special")) return { type: "special", notDayOff: false };
  return { type: null, notDayOff: false };
}

/** Reads a pasted holiday table. Rows it can't read are left out. */
export function parseHolidayPaste(text: string, year: number): PastedHoliday[] {
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return [];
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const rows: string[][] = [];

  if (lines.some((l) => l.includes("\t"))) {
    // One row per line, cells split by tabs
    for (const l of lines) rows.push(l.split("\t").map((c) => c.trim()));
  } else {
    // One cell per line: a row starts at a day name ("Thursday")
    let current: string[] | null = null;
    for (const l of lines) {
      if (DAY_NAMES.includes(l.toLowerCase())) {
        if (current) rows.push(current);
        current = [l];
      } else if (current) current.push(l);
    }
    if (current) rows.push(current);
  }

  const out: PastedHoliday[] = [];
  for (const cells of rows) {
    // Skip a leading day name; the next cell must be the date
    const start = DAY_NAMES.includes((cells[0] ?? "").toLowerCase()) ? 1 : 0;
    const date = pastedDate(cells[start] ?? "", year);
    const name = (cells[start + 1] ?? "").replace(/\s+/g, " ").trim();
    if (!date || name.length < 2) continue; // header row or something else
    const rest = cells
      .slice(start + 2)
      .join(" · ")
      .trim();
    const { type, notDayOff } = pastedType(rest);
    out.push({ date, name: name.slice(0, HOLIDAY_NAME_MAX), type, notDayOff, note: rest });
  }
  return out;
}

// ---------- Reading a screenshot (text recognition output) ----------
//
// Text recognition (tesseract.js, in the browser) gives one line per table
// row with SPACES, not tabs, and sometimes "|" for the grid lines or a
// letter O for a zero:
//   "Thursday Jan O1 New Year's Day National Holiday Regular holiday"
// This turns such lines into the tab-separated rows parseHolidayPaste reads,
// so a screenshot gets the same preview (and can be corrected in the box).

/** Words the "Type" column uses; the name is before them, the comment after */
const TYPE_WORDS = ["national holiday", "regional holiday", "not a public holiday", "government holiday", "observance"];

export function ocrToHolidayTable(text: string): string {
  const out: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/[|¦]/g, " ").replace(/\s+/g, " ").trim();
    const m =
      /^(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\s+([a-z]{3,9})\.?\s*([0-9oOilI]{1,2})\b\s*(.*)$/i.exec(
        line,
      );
    if (!m) continue;
    const [, day, month, rawDay, rest] = m;
    const dayNo = rawDay.replace(/[oO]/g, "0").replace(/[ilI]/g, "1");
    const lower = rest.toLowerCase();
    let name = rest;
    let type = "";
    let comment = "";
    for (const word of TYPE_WORDS) {
      const at = lower.indexOf(word);
      if (at > 0) {
        name = rest.slice(0, at).trim();
        type = rest.slice(at, at + word.length);
        comment = rest.slice(at + word.length).trim();
        break;
      }
    }
    out.push([day, `${month} ${dayNo.padStart(2, "0")}`, name, type, comment].join("\t"));
  }
  return out.join("\n");
}

// ---------- Looking up a day ----------

export type ResolvedDay = {
  plan: DayPlan;
  /** "usual" = from the usual week; "changed" = this date was changed */
  source: "usual" | "changed" | "none";
  change: DayChange | null;
};

/** What one person is scheduled for on one date. */
export function scheduleFor(staffId: string, date: string, weeks: UsualWeek[], changes: DayChange[]): ResolvedDay {
  const change = latestChange(changes, staffId, date);
  if (change) return { plan: change.plan, source: "changed", change };
  const week = weeks.find((w) => w.staffId === staffId);
  const plan = week?.days[weekdayOf(date)] ?? null;
  return { plan, source: plan ? "usual" : "none", change: null };
}

function latestChange(changes: DayChange[], staffId: string, date: string): DayChange | null {
  let found: DayChange | null = null;
  for (const c of changes) if (c.staffId === staffId && c.date === date && (!found || c.at >= found.at)) found = c;
  return found;
}

/** Every date from `from` to `to` (inclusive) */
export function datesBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}
