// GET /staff/export?from=…&to=…
//
// Staff hours CSV, managers only (like the Transactions and Cash Drawer
// CSVs). One row per person per day they clocked in, by date then name,
// with the same numbers as the Staff cards (staffHoursRows → dayWork):
// each record counts on its clock-in day and removed records are left out.
// Someone still clocked in shows "Still clocked in" with their hours so far.
// A clock-out on a later day (overnight) shows its date: "Dec 4, 6:00 AM".
import type { NextRequest } from "next/server";
import { staffForAction } from "@/lib/auth";
import { listStaff } from "@/lib/data/staff";
import { readShifts } from "@/lib/data/timeclock";
import { formatShortDateTime, formatShortDay, formatTime, getShopToday } from "@/lib/date";
import { parseDateRange } from "@/lib/date-range";
import { formatHoursMins, staffHoursRows } from "@/lib/timeclock";
import { toCsv } from "@/lib/transactions";

const outLabel = (date: string, iso: string) =>
  getShopToday(new Date(iso)) === date ? formatTime(iso) : formatShortDateTime(iso);

export async function GET(request: NextRequest) {
  if (!(await staffForAction("manager"))) {
    return new Response("Sign in as a manager to download staff hours.", { status: 403 });
  }

  const { from, to } = parseDateRange(Object.fromEntries(request.nextUrl.searchParams));
  const [shifts, staff] = await Promise.all([readShifts(), listStaff()]);
  const rows = staffHoursRows(shifts, from, to, Date.now(), new Map(staff.map((s) => [s.id, s.name])));

  const csv = toCsv([
    ["Date", "Staff", "First in", "Last out", "Hours worked", "Minutes"],
    ...rows.map((r) => [
      `${formatShortDay(r.date)}, ${r.date.slice(0, 4)}`,
      r.name,
      r.firstIn ? formatTime(r.firstIn) : "",
      r.open ? "Still clocked in" : r.lastOut ? outLabel(r.date, r.lastOut) : "",
      formatHoursMins(r.minutes),
      r.minutes,
    ]),
  ]);

  // A byte-order mark at the start tells Excel the file is UTF-8
  return new Response(`﻿${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="staff-hours-${from}_to_${to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
