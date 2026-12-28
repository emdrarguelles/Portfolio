"use client";
// ThirteenthTable (client): Documents → 13th Month, on the shared DataTable.
// One row per person with pay info (deactivated too) for the picked year.
// Make / Edit opens a form under the row: release date and the pro-rated
// lines (monthly rate × months). View / Print open the saved payslip
// (greyed until made). The server checks everything again
// (saveThirteenthAction → saveThirteenth).
import { useState, useTransition } from "react";
import DocPayslipDialog, { type DocPayslipData } from "@/components/documents/DocPayslipDialog";
import DataTable, { type DataColumn } from "@/components/table/DataTable";
import type { Company } from "@/lib/company";
import { MONTHS_MAX, type ThirteenthLine } from "@/lib/documents";
import { formatPeso } from "@/lib/format";
import { readMoney } from "@/lib/pay-info";
import { saveThirteenthAction } from "../actions";
import DocButtons from "./DocButtons";
import LinesInput, { draftAmount, type LineDraft } from "./LinesInput";
import styles from "./documents.module.css";

export type ThirteenthRow = {
  staffId: string;
  name: string;
  active: boolean;
  /** Current monthly rate (Pay info): the first line starts with it */
  currentRate: number;
  /** null = not made yet for this year */
  doc: { releaseDate: string; lines: ThirteenthLine[] } | null;
  releaseText: string;
  /** "₱15,000.00 × 3 months + ₱16,000.00 × 2 months" */
  linesText: string;
  total: number | null;
  /** "Made Dec 3, 2026, 9:00 AM by Mia" (+ last change) */
  savedText: string;
  payslip: DocPayslipData | null;
};

type Draft = { releaseDate: string; lines: LineDraft[] };

const DASH = "—";

type ThirteenthTableProps = { rows: ThirteenthRow[]; year: number; today: string; company: Company | null };

export default function ThirteenthTable({ rows, year, today, company }: ThirteenthTableProps) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>({ releaseDate: today, lines: [] });
  const [open, setOpen] = useState<{ id: string; print: boolean } | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const openSlip = open ? rows.find((r) => r.staffId === open.id)?.payslip : null;

  function startEdit(r: ThirteenthRow) {
    setEditing(r.staffId);
    setMessage(null);
    setDraft(
      r.doc
        ? {
            releaseDate: r.doc.releaseDate,
            lines: r.doc.lines.map((l) => ({ rate: String(l.rate), months: String(l.months) })),
          }
        : { releaseDate: today, lines: [{ rate: String(r.currentRate), months: "" }] },
    );
  }

  const columns: DataColumn<ThirteenthRow>[] = [
    {
      key: "name",
      label: "Staff",
      width: 170,
      sortValue: (r) => r.name.toLowerCase(),
      cell: (r) => (
        <>
          {r.name}
          {!r.active && <span className={styles.tag}>Deactivated</span>}
        </>
      ),
    },
    {
      key: "release",
      label: "Release date",
      width: 150,
      sortValue: (r) => r.doc?.releaseDate ?? "",
      cell: (r) => (r.doc ? r.releaseText : <span className={styles.attention}>Not made yet</span>),
    },
    { key: "lines", label: "Rate × months", width: 260, cell: (r) => r.linesText || DASH },
    {
      key: "total",
      label: "13th month pay",
      width: 150,
      sortValue: (r) => r.total ?? -1,
      cell: (r) => (r.total === null ? DASH : formatPeso(r.total)),
    },
    {
      key: "saved",
      label: "Saved",
      width: 230,
      cell: (r) => (r.savedText ? <span className={styles.sub}>{r.savedText}</span> : DASH),
    },
    {
      key: "payslip",
      label: "Payslip",
      width: 230,
      cell: (r) => (
        <DocButtons
          made={r.doc !== null}
          editing={editing === r.staffId}
          printBlocked={null}
          onEdit={() => startEdit(r)}
          onView={() => setOpen({ id: r.staffId, print: false })}
          onPrint={() => setOpen({ id: r.staffId, print: true })}
        />
      ),
    },
  ];

  const typedAmounts = draft.lines.map(draftAmount);
  const typedMonths = draft.lines.reduce((t, l) => t + (readMoney(l.months) ?? 0), 0);
  const typedTotal = typedAmounts.reduce<number>((t, a) => t + (a ?? 0), 0);

  const editForm = (r: ThirteenthRow) => (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        setMessage(null);
        startTransition(async () => {
          const result = await saveThirteenthAction(r.staffId, year, draft);
          setMessage(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
          if (result.ok) setEditing(null);
        });
      }}
    >
      <label>
        <span className={styles.label}>Release date</span>
        <input
          type="date"
          className={styles.input}
          required
          disabled={pending}
          value={draft.releaseDate}
          onChange={(e) => setDraft((d) => ({ ...d, releaseDate: e.target.value }))}
        />
      </label>
      <div className={styles.formWide}>
        <LinesInput lines={draft.lines} disabled={pending} onChange={(lines) => setDraft((d) => ({ ...d, lines }))} />
      </div>
      <p className={styles.payNote}>
        {typedMonths > MONTHS_MAX
          ? `The months add up to ${Math.round(typedMonths * 100) / 100}; a year has ${MONTHS_MAX}.`
          : `13th month pay: ${formatPeso(typedTotal)} for ${Math.round(typedMonths * 100) / 100} of ${MONTHS_MAX} months.`}
      </p>
      <div className={styles.payActions}>
        <button type="submit" className={styles.buttonPrimary} disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </button>
        <button type="button" className={styles.buttonSecondary} onClick={() => setEditing(null)}>
          Cancel
        </button>
      </div>
    </form>
  );

  return (
    <>
      {message && (
        <p className={message.ok ? styles.done : styles.errorBox} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
      <DataTable
        label={`13th month, ${year}`}
        columns={columns}
        rows={rows}
        rowKey={(r) => r.staffId}
        empty="No one has pay info yet. Set it under Payroll → Pay info."
        sortable
        initialSort={{ key: "name", dir: "asc" }}
        resizable
        pinFirst
        panel={(r) => (editing === r.staffId ? editForm(r) : null)}
      />
      {open && openSlip && (
        <DocPayslipDialog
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
