// /payroll (server): Payroll → Cut-off, managers only (layout checks). P3a:
// view only. Pick a cut-off (?from=…, 11–25 or 26–10, default the one
// containing today); a summary row per person; pick a person (?person=…,
// default the first; the whole row is clickable) for their day-by-day table.
// Both tables use the shared DataTable (CutoffSummaryTable / CutoffDaysTable);
// this page passes them ready-made text. Rules: lib/payroll.ts.
// P3b: approve OT per day, mark Not marked days Absent / Leave (each saves
// at once), close the cut-off (saves a copy) or reopen it with a reason.
// P5b/P5c: pay numbers (lib/payslip.ts) for everyone with pay info, shown
// as a payslip from the Summary's Payslip column (View; Print once closed).
// A closed cut-off uses the pay info and typed amounts saved when it closed.
// A cut-off picked in someone's last payslip (Documents → Last Payslip) can't
// print that person's payslip here (no double pay).
// 2026-12-04: cut-off dates and pay dates come from the setting
// (lib/cutoff-settings.ts), edited in the EditCutoff panel, shown while
// ?edit=cutoff is set (Edit Cut-off button at the right of the tab row, layout.tsx).
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { closureHistory, loadCutoff, type CutoffPerson } from "@/lib/data/payroll";
import {
  addDays,
  formatDateTime,
  formatDuration,
  formatLongDay,
  formatShortDateTime,
  formatShortDay,
  formatTime,
  getShopToday,
} from "@/lib/date";
import type { RawSearchParams } from "@/lib/date-range";
import {
  ATTENDANCE_LABEL,
  DAY_KIND_LABEL,
  DAY_KINDS,
  GRACE_MINUTES,
  closeProblem,
  weekdayShort,
  type Cutoff,
  type PayrollDay,
  type PayrollSummary,
  type Stamp,
} from "@/lib/payroll";
import { formatTimeOfDay } from "@/lib/schedule";
import CloseCutoff from "./_components/CloseCutoff";
import CutoffDaysTable, { type DayRow } from "./_components/CutoffDaysTable";
import CutoffSummaryTable, { type SummaryRow } from "./_components/CutoffSummaryTable";
import type { PayslipData } from "./_components/PayslipDialog";
import { readCompany } from "@/lib/data/company";
import { readDocuments } from "@/lib/data/documents";
import { paidInFinalPay } from "@/lib/documents";
import { NO_EXTRAS, payslipNumbers } from "@/lib/payslip";
import {
  cutoffFor,
  describePattern,
  nextCutoff,
  pickCutoff,
  previousCutoff,
  ruleOn,
  START_AHEAD_DAYS,
} from "@/lib/cutoff-settings";
import { readCutoffSettings } from "@/lib/data/cutoff-settings";
import EditCutoff from "./_components/EditCutoff";
import { EDIT_PARAM, EDIT_VALUE } from "./_components/edit-param";
import styles from "./_components/cutoff.module.css";

export const metadata = { title: "Payroll" };

type PageProps = { searchParams: Promise<RawSearchParams> };

const cutoffLabel = (c: Cutoff) => `${formatShortDay(c.from)} – ${formatShortDay(c.to)}, ${c.to.slice(0, 4)}`;
const href = (c: Cutoff, person?: string) => `/payroll?from=${c.from}${person ? `&person=${person}` : ""}`;

/** "Normal 2 · Rest day 1" */
function otBreakdown(ot: PayrollSummary["ot"]): string {
  return DAY_KINDS.filter((k) => ot[k])
    .map((k) => `${DAY_KIND_LABEL[k]} ${ot[k]}`)
    .join(" · ");
}

/** "Mia, Dec 3, 2026, 9:00 AM" */
const stampText = (s: Stamp) => `${s.by.name}, ${formatDateTime(s.at)}`;

function scheduleText(d: PayrollDay): string {
  const base = d.plan === null ? "Not set" : "rest" in d.plan ? "Rest day" : formatTimeOfDay(d.plan.start);
  return d.changed ? `${base} (changed)` : base;
}

/** Out on the same day: "6:02 PM"; past midnight: "Dec 4, 1:10 AM" */
function outText(d: PayrollDay): string {
  if (d.stillIn) return "Still in";
  if (!d.lastOut) return "—";
  return getShopToday(new Date(d.lastOut)) === d.date ? formatTime(d.lastOut) : formatShortDateTime(d.lastOut);
}

function toDayRow(d: PayrollDay): DayRow {
  return {
    date: d.date,
    dateText: formatShortDay(d.date),
    weekday: weekdayShort(d.date),
    schedule: scheduleText(d),
    holiday: d.holiday && { name: d.holiday.name, regular: d.holiday.type === "regular" },
    inText: d.firstIn ? formatTime(d.firstIn) : "—",
    outText: outText(d),
    hoursText: d.firstIn ? formatDuration(d.minutes) : "—",
    lateText: d.late === null ? "—" : String(d.late),
    otText: d.firstIn ? String(d.otHours) : "—",
    otHours: d.otHours,
    approvedOt: d.approvedOt,
    otStamp: d.otHours > 0 && d.otBy ? stampText(d.otBy) : null,
    kindText: DAY_KIND_LABEL[d.kind],
    attendance: d.attendance,
    attendanceText: ATTENDANCE_LABEL[d.attendance],
    markStamp: d.markBy ? stampText(d.markBy) : null,
  };
}

export default async function PayrollPage({ searchParams }: PageProps) {
  await requireAdmin();
  const now = new Date();
  const today = getShopToday(now);
  const params = await searchParams;
  const settings = await readCutoffSettings(now);
  const rules = settings.rules;
  const cutoff = pickCutoff(params.from, today, rules);
  const isCurrent = cutoff.from === cutoffFor(today, rules).from;
  const [{ people, closed, pay, paySaved, extras }, history, company, documents] = await Promise.all([
    loadCutoff(cutoff, now),
    closureHistory(cutoff.from),
    readCompany(),
    readDocuments(),
  ]);
  // People whose final pay includes this cut-off: their payslip here doesn't print
  const inFinalPay = paidInFinalPay(documents.finalPay, cutoff.from);
  const chosen: CutoffPerson | undefined = people.find((p) => p.id === params.person) ?? people[0];

  const summaryRows: SummaryRow[] = people.map((p) => ({
    id: p.id,
    name: p.name,
    active: p.active,
    href: href(cutoff, p.id),
    daysWorked: p.summary.daysWorked,
    restDaysWorked: p.summary.restDaysWorked,
    absent: p.summary.absent,
    leave: p.summary.leave,
    notMarked: p.summary.notMarked,
    late: p.summary.lateMinutes,
    ot: p.summary.otTotal,
    otNote: otBreakdown(p.summary.ot),
    approved: p.summary.approvedOtTotal,
    approvedNote: otBreakdown(p.summary.approvedOt),
    hours: formatDuration(p.summary.minutes),
    minutes: p.summary.minutes,
  }));

  const cutoffText = `${formatLongDay(cutoff.from)} to ${formatLongDay(cutoff.to)}`;
  const payslips: Record<string, PayslipData | null> = Object.fromEntries(
    people.map((p) => {
      const fields = pay[p.id];
      if (!fields) return [p.id, null];
      return [
        p.id,
        {
          staffId: p.id,
          from: cutoff.from,
          closed: closed !== null,
          currentPayNote: closed !== null && !paySaved,
          inFinalPay: inFinalPay.has(p.id),
          fullName: fields.fullName,
          position: fields.position,
          payDate: formatLongDay(closed?.payDate ?? cutoff.payDate),
          cutoffText,
          notMarked: p.summary.notMarked,
          numbers: payslipNumbers(
            p.days,
            fields,
            extras[p.id] ?? NO_EXTRAS,
            closed ? (closed.perMonth ?? 2) : cutoff.perMonth,
          ),
        },
      ];
    }),
  );

  const notMarked = people.reduce((n, p) => n + p.summary.notMarked, 0);
  const noSchedule = people.reduce((n, p) => n + p.summary.noSchedule, 0);

  return (
    <div className={styles.page}>
      {params[EDIT_PARAM] === EDIT_VALUE && (
        <EditCutoff
          rules={rules}
          closeHref={href(cutoff, chosen?.id)}
          current={ruleOn(today, rules)}
          currentText={describePattern(ruleOn(today, rules))}
          upcoming={rules
            .filter((r) => r.startsOn > today)
            .map((r) => `From ${formatLongDay(r.startsOn)}: ${describePattern(r)}.`)}
          history={settings.history
            .slice()
            .reverse()
            .map((h) => ({ head: `${formatDateTime(h.at)} by ${h.by.name}`, lines: h.changes }))}
          earliest={settings.earliest}
          latest={addDays(today, START_AHEAD_DAYS)}
        />
      )}

      <nav className={styles.picker} aria-label="Pick a cut-off">
        <Link
          className={styles.arrow}
          href={href(previousCutoff(cutoff, rules), chosen?.id)}
          aria-label="Earlier cut-off"
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </Link>
        <span className={styles.pickerLabel}>
          {cutoffLabel(cutoff)}
          {isCurrent && <span className={styles.current}>Current cut-off</span>}
        </span>
        {isCurrent ? (
          <span className={`${styles.arrow} ${styles.arrowOff}`} aria-hidden="true">
            <ChevronRight size={18} />
          </span>
        ) : (
          <Link className={styles.arrow} href={href(nextCutoff(cutoff, rules), chosen?.id)} aria-label="Later cut-off">
            <ChevronRight size={18} aria-hidden="true" />
          </Link>
        )}
      </nav>

      <CloseCutoff
        from={cutoff.from}
        closedLine={closed ? `Closed ${formatDateTime(closed.closed.at)} by ${closed.closed.by.name}` : null}
        closeBlocked={closed ? null : closeProblem(cutoff, today, people)}
        history={history.flatMap((c) =>
          c.reopened
            ? [
                `Closed ${formatDateTime(c.closed.at)} by ${c.closed.by.name}.`,
                `Reopened ${formatDateTime(c.reopened.at)} by ${c.reopened.by.name}. Reason: ${c.reopened.reason}`,
              ]
            : [],
        )}
      />

      <p className={styles.hint}>
        Worked out from clock-ins, schedules and holidays. Overtime counts only once a Super Admin approves it in the
        day table below; Absent and On Leave are marked there too. Each change saves at once.
      </p>

      {(notMarked > 0 || noSchedule > 0) && (
        <p className={styles.warn} role="status">
          {notMarked > 0 &&
            `${notMarked} past working ${notMarked === 1 ? "day has" : "days have"} no clock-in ("Not marked"): mark each one Absent or On Leave in that person's day table. `}
          {noSchedule > 0 && (
            <>
              {noSchedule} past {noSchedule === 1 ? "day has" : "days have"} no schedule and no clock-in. Set them under{" "}
              <Link href="/payroll/schedules">Schedules</Link>.
            </>
          )}
        </p>
      )}

      {people.length === 0 ? (
        <p className={styles.hint}>There are no staff yet.</p>
      ) : (
        <section className={styles.section} aria-label="Summary">
          <h2 className={styles.title}>Summary</h2>
          <CutoffSummaryTable
            rows={summaryRows}
            chosenId={chosen?.id ?? null}
            closed={closed !== null}
            payslips={payslips}
            company={company}
          />
        </section>
      )}

      {chosen && (
        <section className={styles.section} aria-label={`${chosen.name}, day by day`}>
          <h2 className={styles.title}>
            {chosen.name}: {cutoffLabel(cutoff)}
          </h2>
          <p className={styles.hint}>
            Late counts from the schedule start; up to {GRACE_MINUTES} minutes is not counted. Suggested OT is time past
            9 hours from first In to last Out, in whole hours, only when it is more than 1 hour.
          </p>
          <CutoffDaysTable
            staffId={chosen.id}
            closed={closed !== null}
            days={chosen.days.map(toDayRow)}
            footer={{
              hours: formatDuration(chosen.summary.minutes),
              late: chosen.summary.lateMinutes,
              ot: chosen.summary.otTotal,
              approved: chosen.summary.approvedOtTotal,
              note: [
                `${chosen.summary.daysWorked} days worked`,
                chosen.summary.restDaysWorked > 0 && `${chosen.summary.restDaysWorked} on a rest day`,
                chosen.summary.absent > 0 && `${chosen.summary.absent} absent`,
                chosen.summary.leave > 0 && `${chosen.summary.leave} on leave`,
              ]
                .filter(Boolean)
                .join(", "),
            }}
          />
        </section>
      )}
    </div>
  );
}
