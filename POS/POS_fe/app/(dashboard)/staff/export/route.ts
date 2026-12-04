// GET /staff/export?from=…&to=…
//
// Staff hours CSV, for Super Admins and roles ticked for staff hours (like
// the Transactions and Cash Drawer CSVs). ?branch like the other pages:
// Super Admin picks one branch or all (then a Branch column, one row per
// person per day per branch); Branch Supervisor: home branch. One row per person per day they clocked in, by date then name,
// with the same numbers as the Staff cards (staffHoursRows → dayWork):
// each record counts on its clock-in day and removed records are left out.
// Someone still clocked in shows "Still clocked in" with their hours so far.
// A clock-out on a later day (overnight) shows its date: "Dec 4, 6:00 AM".
import type { NextRequest } from "next/server";
import { NOT_TICKED_ERROR, staffWithPermission } from "@/lib/auth";
import { branchIdsFor, branchViewLabel } from "@/lib/branch-view";
import { readBranchView } from "@/lib/data/branches";
import { listStaff } from "@/lib/data/staff";
import { readShifts } from "@/lib/data/timeclock";
import { formatShortDateTime, formatShortDay, formatTime, getShopToday } from "@/lib/date";
import { parseDateRange } from "@/lib/date-range";
import { formatHoursMins, staffHoursRowsByBranch } from "@/lib/timeclock";
import { toCsv } from "@/lib/transactions";

const outLabel = (date: string, iso: string) =>
  getShopToday(new Date(iso)) === date ? formatTime(iso) : formatShortDateTime(iso);

export async function GET(request: NextRequest) {
  const me = await staffWithPermission("staffHours");
  if (!me) return new Response(NOT_TICKED_ERROR, { status: 403 });

  const raw = Object.fromEntries(request.nextUrl.searchParams);
  const { from, to } = parseDateRange(raw);
  const shown = await readBranchView(raw.branch, me);
  const branch = shown.view;
  if (branch === null) return new Response("This tablet has no branch yet.", { status: 400 });
  const all = branch === "all";
  const [shifts, staff] = await Promise.all([readShifts(), listStaff()]);
  const rows = staffHoursRowsByBranch(
    shifts,
    from,
    to,
    Date.now(),
    branchIdsFor(branch, shown.branches, shifts),
    new Map(staff.map((s) => [s.id, s.name])),
  );

  const csv = toCsv([
    ["Date", "Staff", ...(all ? ["Branch"] : []), "First in", "Last out", "Hours worked", "Minutes"],
    ...rows.map((r) => [
      `${formatShortDay(r.date)}, ${r.date.slice(0, 4)}`,
      r.name,
      ...(all ? [branchViewLabel(r.branchId, shown.branches)] : []),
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
      "Content-Disposition": `attachment; filename="staff-hours-${all ? "all-branches" : `branch-${branch}`}-${from}_to_${to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
