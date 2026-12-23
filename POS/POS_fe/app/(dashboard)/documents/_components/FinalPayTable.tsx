"use client";
// FinalPayTable (client): Documents → Last Payslip (the final pay of
// someone leaving), on the shared DataTable.
// One row per person with pay info (deactivated too). Make / Edit opens a
// form under the row: release date, the last cut-off to include (one of
// that person's closed cut-offs, or None), pro-rated 13th month lines,
// unused SIL days and a Misc. deduction; the Total Pay shows as you type.
// View / Print open the saved payslip (greyed until made). The server
// checks everything again (saveFinalPayAction → saveFinalPay).
import { useState, useTransition } from "react";
import DocPayslipDialog, { type DocPayslipData } from "@/components/documents/DocPayslipDialog";
import DataTable, { type DataColumn } from "@/components/table/DataTable";
import type { Company } from "@/lib/company";
import { finalPayNumbers, silDaily, type ThirteenthLine } from "@/lib/documents";
import { formatPeso } from "@/lib/format";
import { moneyTyping, readMoney } from "@/lib/pay-info";
import type { PayslipNumbers } from "@/lib/payslip";
import { saveFinalPayAction } from "../actions";
import DocButtons from "./DocButtons";
import LinesInput, { draftAmount, type LineDraft } from "./LinesInput";
import styles from "./documents.module.css";

export type CutoffOption = {
  from: string;
  /** "Apr 26 – May 10, 2026" */
  label: string;
  /** That cut-off's payslip numbers, as closed */
  numbers: PayslipNumbers;
  /** Its saved monthly rate (Unused SIL uses it) */
  monthly: number;
};

export type FinalPayRow = {
  staffId: string;
  name: string;
  active: boolean;
  currentRate: number;
  /** This person's closed cut-offs, latest first */
  cutoffs: CutoffOption[];
  /** null = not made yet */
  doc: {
    releaseDate: string;
    cutoffFrom: string | null;
    lines: ThirteenthLine[];
    silDays: number;
    miscDeduction: number;
  } | null;
  releaseText: string;
  /** "Apr 26 – May 10, 2026" / "None" / "Apr 26 – May 10, 2026 (reopened)" */
  cutoffText: string;
  /** The picked cut-off's dates, even when reopened ("Apr 26 – May 10, 2026") */
  pickedLabel: string | null;
  /** The picked cut-off was reopened since (not included until closed again) */
  reopened: boolean;
  total: number | null;
  savedText: string;
  payslip: DocPayslipData | null;
};

type Draft = { releaseDate: string; cutoffFrom: string; lines: LineDraft[]; silDays: string; miscDeduction: string };

const DASH = "—";

/** The typed form as the server's numbers would read it (incomplete lines left out) */
function previewTotal(r: FinalPayRow, d: Draft): { total: number; daily: number } {
  const picked = r.cutoffs.find((c) => c.from === d.cutoffFrom) ?? null;
  const monthly = picked?.monthly ?? r.currentRate;
  const lines = d.lines.flatMap((l) => {
    const rate = readMoney(l.rate);
    const months = readMoney(l.months);
    return draftAmount(l) === null || rate === null || months === null ? [] : [{ rate, months }];
  });
  const n = finalPayNumbers(
    { lines, silDays: readMoney(d.silDays) ?? 0, miscDeduction: readMoney(d.miscDeduction) ?? 0 },
    picked?.numbers ?? null,
    monthly,
    formatPeso,
  );
  return { total: n.totalPay, daily: silDaily(monthly) };
}

type FinalPayTableProps = { rows: FinalPayRow[]; today: string; company: Company | null };

export default function FinalPayTable({ rows, today, company }: FinalPayTableProps) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>({
    releaseDate: today,
    cutoffFrom: "",
    lines: [],
    silDays: "",
    miscDeduction: "",
  });
  const [open, setOpen] = useState<{ id: string; print: boolean } | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const openSlip = open ? rows.find((r) => r.staffId === open.id)?.payslip : null;

  function startEdit(r: FinalPayRow) {
    setEditing(r.staffId);
    setMessage(null);
    const d = r.doc;
    setDraft(
      d
        ? {
            releaseDate: d.releaseDate,
            // A reopened cut-off can't be picked until it is closed again
            cutoffFrom: d.cutoffFrom && r.cutoffs.some((c) => c.from === d.cutoffFrom) ? d.cutoffFrom : "",
            lines: d.lines.map((l) => ({ rate: String(l.rate), months: String(l.months) })),
            silDays: d.silDays ? String(d.silDays) : "",
            miscDeduction: d.miscDeduction ? d.miscDeduction.toFixed(2) : "",
          }
        : {
            releaseDate: today,
            cutoffFrom: r.cutoffs[0]?.from ?? "",
            lines: [{ rate: String(r.currentRate), months: "" }],
            silDays: "",
            miscDeduction: "",
          },
    );
  }

  const columns: DataColumn<FinalPayRow>[] = [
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
    {
      key: "cutoff",
      label: "Last cut-off included",
      width: 220,
      cell: (r) =>
        !r.doc ? DASH : r.reopened ? <span className={styles.attention}>{r.cutoffText}</span> : r.cutoffText,
    },
    {
      key: "total",
      label: "Total Pay",
      width: 140,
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
          printBlocked={r.payslip?.printBlocked ?? null}
          onEdit={() => startEdit(r)}
          onView={() => setOpen({ id: r.staffId, print: false })}
          onPrint={() => setOpen({ id: r.staffId, print: true })}
        />
      ),
    },
  ];

  const editForm = (r: FinalPayRow) => {
    const preview = previewTotal(r, draft);
    return (
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          setMessage(null);
          startTransition(async () => {
            const result = await saveFinalPayAction(r.staffId, { ...draft, cutoffFrom: draft.cutoffFrom || null });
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
        <label className={styles.payWide}>
          <span className={styles.label}>Last cut-off to include (closed cut-offs only)</span>
          <select
            className={styles.input}
            disabled={pending}
            value={draft.cutoffFrom}
            onChange={(e) => setDraft((d) => ({ ...d, cutoffFrom: e.target.value }))}
          >
            <option value="">None</option>
            {r.cutoffs.map((c) => (
              <option key={c.from} value={c.from}>
                {c.label} (Total Pay {formatPeso(c.numbers.totalPay)})
              </option>
            ))}
          </select>
        </label>
        {r.reopened && (
          <p className={`${styles.payNote} ${styles.attention}`}>
            The cut-off picked before ({r.pickedLabel}) was reopened. Close it again under Payroll → Cut-off to pick it
            here.
          </p>
        )}
        <div className={styles.formWide}>
          <span className={styles.label}>Pro-rated 13th month (leave blank if none)</span>
          <LinesInput lines={draft.lines} disabled={pending} onChange={(lines) => setDraft((d) => ({ ...d, lines }))} />
        </div>
        <label>
          <span className={styles.label}>Unused SIL (days)</span>
          <input
            className={styles.input}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            disabled={pending}
            value={draft.silDays}
            onChange={(e) =>
              setDraft((d) => ({ ...d, silDays: moneyTyping(e.target.value).replace(/^(\d{2})\d+/, "$1") }))
            }
          />
        </label>
        <label>
          <span className={styles.label}>Misc. deduction (₱)</span>
          <input
            className={styles.input}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            disabled={pending}
            value={draft.miscDeduction}
            onChange={(e) => setDraft((d) => ({ ...d, miscDeduction: moneyTyping(e.target.value) }))}
          />
        </label>
        <p className={styles.payNote}>
          Unused SIL is paid at the daily rate, {formatPeso(preview.daily)} (monthly rate × 12 ÷ 313
          {draft.cutoffFrom ? ", using the rate saved with that cut-off" : ""}). Total Pay as typed:{" "}
          <strong>{formatPeso(preview.total)}</strong>.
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
  };

  return (
    <>
      {message && (
        <p className={message.ok ? styles.done : styles.errorBox} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
      <DataTable
        label="Last payslip"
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
