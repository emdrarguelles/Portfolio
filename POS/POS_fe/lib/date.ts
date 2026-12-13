// Date and time helpers.
//
// Both branches are in the Philippines, so times are always read in
// Asia/Manila. The server might run in another time zone (e.g. UTC when
// deployed); naming the zone keeps "Good morning" and "today" correct.
//
// Calendar dates are passed around as "YYYY-MM-DD" strings (the same format
// <input type="date"> and the URL use). Date maths on them is done in UTC,
// where every day is exactly 24 hours, so nothing shifts by a day.

export const SHOP_TIME_ZONE = "Asia/Manila";

const hourFormatter = new Intl.DateTimeFormat("en-PH", {
  hour: "numeric",
  hourCycle: "h23", // 0-23, so midnight is 0, not 12
  timeZone: SHOP_TIME_ZONE,
});

// en-CA happens to format dates as YYYY-MM-DD
const isoDateFormatter = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: SHOP_TIME_ZONE,
});

/** The hour (0-23) in Manila for the given moment. */
export function getShopHour(date: Date = new Date()): number {
  const hourPart = hourFormatter.formatToParts(date).find((p) => p.type === "hour");
  return Number(hourPart?.value ?? 0);
}

/** 0-11 → morning, 12-17 → afternoon, 18-23 → evening */
export function getGreeting(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/** Today's date in Manila, as "YYYY-MM-DD". */
export function getShopToday(date: Date = new Date()): string {
  return isoDateFormatter.format(date);
}

/** True for a real calendar date in "YYYY-MM-DD" form ("2026-02-30" is false). */
export function isValidDateString(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = toUtcDate(value);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function toUtcDate(value: string): Date {
  return new Date(`${value}T00:00:00Z`);
}

/** "2026-12-01" + 1 → "2026-12-02" */
export function addDays(value: string, days: number): string {
  const d = toUtcDate(value);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole days from `from` to `to`: same day → 0, next day → 1. */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcDate(to).getTime() - toUtcDate(from).getTime()) / 86_400_000);
}

const shortDayFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

const monthFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-12-01" → "Dec 1" */
export function formatShortDay(value: string): string {
  return shortDayFormatter.format(toUtcDate(value));
}

const longDayFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-05-15" → "May 15, 2026" (payslips) */
export function formatLongDay(value: string): string {
  return longDayFormatter.format(toUtcDate(value));
}

/** "2026-12" → "Dec 2026" */
export function formatMonth(yearMonth: string): string {
  return monthFormatter.format(toUtcDate(`${yearMonth}-01`));
}

/** 0 → "12am", 13 → "1pm" */
export function formatHour(hour: number): string {
  const suffix = hour < 12 ? "am" : "pm";
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}${suffix}`;
}

const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: SHOP_TIME_ZONE,
});

/** An ISO time → "Dec 1, 2026, 2:05 PM" in Manila time */
export function formatDateTime(iso: string): string {
  return dateTimeFormatter.format(new Date(iso));
}

const timeFormatter = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: SHOP_TIME_ZONE,
});

/** An ISO time → "2:05 PM" in Manila time */
export function formatTime(iso: string): string {
  return timeFormatter.format(new Date(iso));
}

const syncedPartsFormatter = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  weekday: "long",
  hour: "numeric",
  minute: "2-digit",
  timeZone: SHOP_TIME_ZONE,
});

/** An ISO time → "Dec 13, 2026, Sunday, 8:52 PM" in Manila time (Dashboard's Last synced) */
export function formatSyncedAt(iso: string): string {
  const parts = syncedPartsFormatter.formatToParts(new Date(iso));
  const v = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return `${v("month")} ${v("day")}, ${v("year")}, ${v("weekday")}, ${v("hour")}:${v("minute")} ${v("dayPeriod")}`;
}

const shortDateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: SHOP_TIME_ZONE,
});

/** An ISO time → "Dec 3, 8:02 AM" in Manila time (no year) */
export function formatShortDateTime(iso: string): string {
  return shortDateTimeFormatter.format(new Date(iso));
}

const dateTimeInputFormatter = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: SHOP_TIME_ZONE,
});

/** An ISO time → "2026-12-03T14:05" (Manila), the format <input type="datetime-local"> uses. */
export function toShopDateTimeInput(iso: string): string {
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    dateTimeInputFormatter.formatToParts(new Date(iso)).find((p) => p.type === type)?.value ?? "00";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

/**
 * "2026-12-03T14:05" read as Manila time → an ISO time, or null if it isn't
 * a real date and time. Manila is UTC+8 all year (no daylight saving), so
 * the offset is fixed, whatever time zone the tablet or server is set to.
 */
export function fromShopDateTimeInput(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match || !isValidDateString(match[1]) || Number(match[2]) > 23 || Number(match[3]) > 59) return null;
  return new Date(`${value}:00+08:00`).toISOString();
}

/** 485 → "8h 05m" */
export function formatDuration(minutes: number): string {
  const whole = Math.max(0, Math.floor(minutes));
  return `${Math.floor(whole / 60)}h ${String(whole % 60).padStart(2, "0")}m`;
}

/** "Dec 1, 12:00am – Dec 3, 11:59pm", like the reference screenshot. */
export function formatRangeLabel(from: string, to: string): string {
  return `${formatShortDay(from)}, 12:00am – ${formatShortDay(to)}, 11:59pm`;
}
