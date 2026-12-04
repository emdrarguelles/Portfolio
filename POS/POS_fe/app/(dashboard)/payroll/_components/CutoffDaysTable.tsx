"use client";
// CutoffDaysTable (client): one person's days on Payroll → Cut-off, on the
// shared DataTable (draggable widths, Date column pinned; kept in date
// order, so headers don't sort). Approved OT picker and Absent / On Leave
// buttons save at once; a closed cut-off shows plain values. Who / when of a
// mark or an approved OT sits in a Tip (hover / tap) so each row stays one
// line and the whole cut-off fits a full screen. The page (server) passes
// ready-made text so the server and the tablet agree.
import DataTable, { type DataColumn } from "@/components/table/DataTable";
import type { Attendance } from "@/lib/payroll";
import ApproveOt from "./ApproveOt";
import MarkDay from "./MarkDay";
import Tip from "./Tip";
import styles from "./cutoff.module.css";

export type DayRow = {
  date: string;
  /** "Dec 1" */
  dateText: string;
  /** "Mon" */
  weekday: string;
  /** "7:00 AM", "Rest day", "Not set", + " (changed)" */
  schedule: string;
  holiday: { name: string; regular: boolean } | null;
  inText: string;
  outText: string;
  hoursText: string;
  lateText: string;
  otText: string;
  otHours: number;
  approvedOt: number;
  /** "Mia, Dec 3, 2026, 9:00 AM" or null */
  otStamp: string | null;
  kindText: string;
  attendance: Attendance;
  attendanceText: string;
  markStamp: string | null;
};

export type DaysFooter = { hours: string; late: number; ot: number; approved: number; note: string };

type CutoffDaysTableProps = {
  staffId: string;
  closed: boolean;
  days: DayRow[];
  footer: DaysFooter;
};

const markable = (a: Attendance) => a === "not_marked" || a === "absent" || a === "leave";

export default function CutoffDaysTable({ staffId, closed, days, footer }: CutoffDaysTableProps) {
  const text = (key: keyof DayRow & string, label: string, width: number): DataColumn<DayRow> => ({
    key,
    label,
    width,
    cell: (d) => d[key] as string,
  });

  const columns: DataColumn<DayRow>[] = [
    text("dateText", "Date", 90),
    text("weekday", "Day", 70),
    text("schedule", "Schedule", 140),
    {
      key: "holiday",
      label: "Holiday",
      width: 190,
      cell: (d) =>
        d.holiday ? (
          <>
            {d.holiday.name}
            <span className={d.holiday.regular ? styles.tagRegular : styles.tagSpecial}>
              {d.holiday.regular ? "Regular" : "Special"}
            </span>
          </>
        ) : (
          "—"
        ),
    },
    text("inText", "In", 100),
    text("outText", "Out", 110),
    text("hoursText", "Hours worked", 120),
    text("lateText", "Late (min)", 100),
    text("otText", "Suggested OT (hours)", 160),
    {
      key: "approved",
      label: "Approved OT (hours)",
      width: 170,
      cell: (d) =>
        d.otHours === 0 ? (
          "—"
        ) : (
          <Tip tip={d.otStamp && `Approved OT chosen by ${d.otStamp}`} tappable={closed}>
            {closed ? d.approvedOt : <ApproveOt staffId={staffId} date={d.date} max={d.otHours} value={d.approvedOt} />}
          </Tip>
        ),
    },
    text("kindText", "Day kind", 170),
    {
      key: "attendance",
      label: "Attendance",
      width: 200,
      cell: (d) => {
        const stamp = d.markStamp && `Marked by ${d.markStamp}`;
        return !closed && markable(d.attendance) ? (
          <MarkDay
            staffId={staffId}
            date={d.date}
            value={d.attendance === "not_marked" ? null : d.attendance}
            stamp={stamp}
          />
        ) : (
          <Tip tip={stamp}>
            <span className={`${styles.badge} ${styles[`att_${d.attendance}`]}`}>{d.attendanceText}</span>
          </Tip>
        );
      },
    },
  ];

  return (
    <DataTable
      label="Day by day"
      columns={columns}
      rows={days}
      rowKey={(d) => d.date}
      empty="No days in this cut-off."
      resizable
      pinFirst
      rowClassName={(d) => (d.attendance === "rest" ? styles.restRow : undefined)}
      footer={{
        dateText: "Total",
        hoursText: footer.hours,
        lateText: footer.late,
        otText: footer.ot,
        approved: footer.approved,
        attendance: footer.note,
      }}
    />
  );
}
