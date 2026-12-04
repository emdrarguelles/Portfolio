// /staff/records (server): Time Records, for Super Admins and roles ticked
// for it (Settings → Access Level). ?branch: Super Admin picks a branch or
// All branches (then a Branch column); Branch Supervisor: home branch. Shifts clocked in on
// the chosen days (?from=…&to=…, default today), plus anyone still clocked
// in from an earlier day, so a forgotten clock-out always shows up. A
// manager can fix a time or add a missing clock-out, add a record that was
// never clocked, or remove a wrong one (kept, crossed out), with a reason.
import BranchPicker from "@/components/filters/BranchPicker";
import DateRangePicker from "@/components/filters/DateRangePicker";
import NoBranchNotice from "@/components/branch/NoBranchNotice";
import { OLDEST_BRANCH_ID, branchViewLabel, branchViewOptions, inBranchView, picksBranch } from "@/lib/branch-view";
import { readBranchView } from "@/lib/data/branches";
import { requirePermission } from "@/lib/auth";
import { listActiveStaff } from "@/lib/data/staff";
import { listShiftsForRecords } from "@/lib/data/timeclock";
import { formatDateTime, formatDuration, formatTime, getShopToday, toShopDateTimeInput } from "@/lib/date";
import { parseDateRange, type RawSearchParams } from "@/lib/date-range";
import { FIELD_LABEL, workedMinutes, type Shift, type ShiftEdit, type ShiftNote } from "@/lib/timeclock";
import TimeRecords, { type TimeRecordRow } from "../_components/TimeRecords";
import styles from "../_components/staff.module.css";

export const metadata = { title: "Time Records" };

type PageProps = { searchParams: Promise<RawSearchParams> };

function editLine(edit: ShiftEdit): string {
  const what = edit.changes
    .map(
      (c) =>
        `${FIELD_LABEL[c.field].toLowerCase()} from ${c.from ? formatDateTime(c.from) : "no clock-out"} to ${formatDateTime(c.to)}`,
    )
    .join(", and ");
  return `${formatDateTime(edit.at)}: ${edit.by.name} changed ${what}. Reason: ${edit.reason}`;
}

const noteLine = (note: ShiftNote, did: string) =>
  `${formatDateTime(note.at)}: ${note.by.name} ${did}. Reason: ${note.reason}`;

function toRow(shift: Shift): Omit<TimeRecordRow, "branch"> {
  const minutes = workedMinutes(shift);
  const sameDay = shift.clockOut && getShopToday(new Date(shift.clockOut)) === getShopToday(new Date(shift.clockIn));
  return {
    id: shift.id,
    name: shift.staff.name,
    clockIn: formatDateTime(shift.clockIn),
    clockOut: shift.clockOut ? (sameDay ? formatTime(shift.clockOut) : formatDateTime(shift.clockOut)) : null,
    worked: minutes === null ? null : formatDuration(minutes),
    clockInInput: toShopDateTimeInput(shift.clockIn),
    clockOutInput: shift.clockOut ? toShopDateTimeInput(shift.clockOut) : "",
    history: shift.edits.map(editLine),
    added: shift.added ? noteLine(shift.added, "added this record") : null,
    removed: shift.removed ? noteLine(shift.removed, "removed this record; its hours don't count") : null,
  };
}

export default async function TimeRecordsPage({ searchParams }: PageProps) {
  const me = await requirePermission("timeRecords");
  const now = new Date();
  const today = getShopToday(now);
  const raw = await searchParams;
  const { from, to } = parseDateRange(raw, today);
  // One branch, or "all" (Super Admin); Branch Supervisor: home branch; others: this tablet's branch
  const shown = await readBranchView(raw.branch, me);
  if (shown.view === null) return <NoBranchNotice isAdmin={false} what="Time Records" />;
  const branch = shown.view;
  const [shifts, staff] = await Promise.all([listShiftsForRecords(from, to), listActiveStaff()]);
  const name = (id: number | undefined) => branchViewLabel(id ?? OLDEST_BRANCH_ID, shown.branches);
  const rows = shifts.filter(inBranchView(branch)).map((s) => ({ ...toRow(s), branch: name(s.branchId) }));

  return (
    <>
      <div className={styles.toolbar}>
        {picksBranch(me) && (
          <BranchPicker value={String(branch)} options={branchViewOptions(shown.branches, shown.tabletBranchId)} />
        )}
        <DateRangePicker from={from} to={to} max={today} legend="Clocked in on" />
      </div>
      <TimeRecords
        rows={rows}
        showBranch={branch === "all"}
        staff={staff.map((p) => ({ id: p.id, name: p.name }))}
        maxInput={toShopDateTimeInput(now.toISOString())}
      />
    </>
  );
}
