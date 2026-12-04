"use client";
// CutoffSummaryTable (client): Payroll → Cut-off Summary on the shared
// DataTable (sortable, draggable widths, Staff column pinned). Clicking
// anywhere on a row shows that person's days below; the name stays a real
// link (keyboard, open in new tab). The page (server) passes ready-made text
// so the server and the tablet agree on dates and numbers.
// Payslip column (P5c): View opens the payslip (PayslipDialog); Print opens
// it straight into the print dialog. Both always show; when one can't be
// used it is greyed out and hovering says why (developer, 2026-12-03):
// Print on an open cut-off → "Close the cut-off to print"; no pay info →
// both greyed, "Set this person's pay info first (Payroll → Pay info)";
// cut-off picked in that person's last payslip → Print greyed, "Paid in
// last payslip (Documents → Last Payslip)" (no double pay; View still works).
import { useState } from "react";
import HoverTip from "@/components/ui/HoverTip";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DataTable, { type DataColumn } from "@/components/table/DataTable";
import type { Company } from "@/lib/company";
import PayslipDialog, { IN_FINAL_PAY_NOTE, type PayslipData } from "./PayslipDialog";
import styles from "./cutoff.module.css";

export type SummaryRow = {
  id: string;
  name: string;
  active: boolean;
  href: string;
  daysWorked: number;
  restDaysWorked: number;
  absent: number;
  leave: number;
  notMarked: number;
  late: number;
  ot: number;
  /** "Normal 2 · Rest day 1"; "" when none */
  otNote: string;
  approved: number;
  approvedNote: string;
  hours: string;
  minutes: number;
};

const count = (key: keyof SummaryRow & string, label: string, width = 110): DataColumn<SummaryRow> => ({
  key,
  label,
  width,
  cell: (r) => r[key] as number,
  sortValue: (r) => r[key] as number,
});

type CutoffSummaryTableProps = {
  rows: SummaryRow[];
  chosenId: string | null;
  closed: boolean;
  /** Per staff id; null = no pay info */
  payslips: Record<string, PayslipData | null>;
  company: Company | null;
};

const NO_PAY_TIP = "Set this person's pay info first (Payroll → Pay info)";

export default function CutoffSummaryTable({ rows, chosenId, closed, payslips, company }: CutoffSummaryTableProps) {
  const router = useRouter();
  const [open, setOpen] = useState<{ id: string; print: boolean } | null>(null);
  const openSlip = open ? payslips[open.id] : null;
  const columns: DataColumn<SummaryRow>[] = [
    {
      key: "name",
      label: "Staff",
      width: 170,
      sortValue: (r) => r.name.toLowerCase(),
      cell: (r) => (
        <>
          <Link href={r.href} className={styles.personLink} scroll={false}>
            {r.name}
          </Link>
          {!r.active && <span className={styles.tag}>Deactivated</span>}
        </>
      ),
    },
    count("daysWorked", "Days worked"),
    count("restDaysWorked", "Rest days worked", 130),
    count("absent", "Absent", 90),
    count("leave", "On Leave", 100),
    {
      ...count("notMarked", "Not marked"),
      cell: (r) => <span className={r.notMarked > 0 ? styles.attention : undefined}>{r.notMarked}</span>,
    },
    count("late", "Late (min)"),
    {
      key: "ot",
      label: "Suggested OT (hours)",
      width: 170,
      sortValue: (r) => r.ot,
      cell: (r) => (
        <>
          {r.ot}
          {r.otNote && <span className={styles.sub}>{r.otNote}</span>}
        </>
      ),
    },
    {
      key: "approved",
      label: "Approved OT (hours)",
      width: 170,
      sortValue: (r) => r.approved,
      cell: (r) => (
        <>
          {r.approved}
          {r.approvedNote && <span className={styles.sub}>{r.approvedNote}</span>}
        </>
      ),
    },
    { key: "hours", label: "Hours worked", width: 120, sortValue: (r) => r.minutes, cell: (r) => r.hours },
    {
      key: "payslip",
      label: "Payslip",
      // Room for both buttons even when the table shrinks to fit (70% floor)
      width: 210,
      cell: (r) => {
        const hasPay = payslips[r.id] != null;
        const viewWhy = hasPay ? null : NO_PAY_TIP;
        const printWhy = !hasPay
          ? NO_PAY_TIP
          : !closed
            ? "Close the cut-off to print"
            : payslips[r.id]?.inFinalPay
              ? IN_FINAL_PAY_NOTE
              : null;
        return (
          <span className={styles.slipButtons}>
            <HoverTip tip={viewWhy}>
              <button
                type="button"
                className={styles.slipButton}
                disabled={!hasPay}
                onClick={() => setOpen({ id: r.id, print: false })}
              >
                View
              </button>
            </HoverTip>
            <HoverTip tip={printWhy}>
              <button
                type="button"
                className={styles.slipButton}
                disabled={printWhy !== null}
                onClick={() => setOpen({ id: r.id, print: true })}
              >
                Print
              </button>
            </HoverTip>
          </span>
        );
      },
    },
  ];

  return (
    <>
      <DataTable
        label="Summary"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        empty="There are no staff yet."
        sortable
        initialSort={{ key: "name", dir: "asc" }}
        resizable
        pinFirst
        onRowClick={(r) => router.push(r.href, { scroll: false })}
        isChosen={(r) => r.id === chosenId}
      />
      {open && openSlip && (
        <PayslipDialog
          key={`${open.id}-${open.print}`}
          data={openSlip}
          company={company}
          printNow={open.print}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}
