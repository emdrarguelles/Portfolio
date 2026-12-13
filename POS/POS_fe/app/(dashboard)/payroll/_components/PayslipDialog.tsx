"use client";
// PayslipDialog (client): Payroll → Cut-off → Summary → Payslip "View" /
// "Print" (P5c). The payslip in the layout of the developer's
// sample_payslip2: company header, "Payslip for the period" (pay date),
// Name / Position, Monthly Rate / Payroll Cut-off, EARNINGS | DEDUCTIONS
// side by side, Total Pay (net) | Total Deductions, the two signatories and
// the Employee Acknowledgment. The dialog and sheet are the shared ones in
// components/documents (also used by Documents → 13th Month / Last Payslip).
// - Open cut-off: the four typed amounts (Allowance, Incentives, Misc. ×2)
//   are boxes that save when you leave them (saveExtraAction); a "Not
//   final" note shows; no Print.
// - Closed cut-off: plain values and Print (the browser's print dialog;
//   only the payslip prints, via the global "print-area" rule).
// - In someone's last payslip (Documents → Last Payslip): View only, no Print, so
//   the same cut-off is never paid twice.
// Numbers: payslipNumbers (lib/payslip.ts), worked out by the page.
import { useState, useTransition } from "react";
import DocumentDialog from "@/components/documents/DocumentDialog";
import PayslipSheet, { Indent, type SheetRow } from "@/components/documents/PayslipSheet";
import styles from "@/components/documents/documents.module.css";
import type { Company } from "@/lib/company";
import { formatPeso } from "@/lib/format";
import { moneyTyping } from "@/lib/pay-info";
import { basicPayLabel, EXTRA_LABEL, type PayExtras, type PayslipNumbers } from "@/lib/payslip";
import { saveExtraAction } from "../actions";

export type PayslipData = {
  staffId: string;
  /** First day of the cut-off (for saving) */
  from: string;
  closed: boolean;
  /** Closed before pay info was saved with cut-offs: uses current pay info */
  currentPayNote: boolean;
  /** This cut-off is in the person's final pay (Documents): no Print here */
  inFinalPay: boolean;
  fullName: string;
  position: string;
  /** "May 15, 2026" */
  payDate: string;
  /** "April 26, 2026 to May 10, 2026" */
  cutoffText: string;
  /** Not marked days in an open cut-off (not deducted yet) */
  notMarked: number;
  numbers: PayslipNumbers;
};

export const IN_FINAL_PAY_NOTE = "Paid in last payslip (Documents → Last Payslip)";

type PayslipDialogProps = {
  data: PayslipData;
  company: Company | null;
  /** Open straight into the print dialog */
  printNow: boolean;
  onClose: () => void;
};

const toText = (n: number) => (n === 0 ? "" : n.toFixed(2));

export default function PayslipDialog({ data, company, printNow, onClose }: PayslipDialogProps) {
  const n = data.numbers;
  const [typed, setTyped] = useState<Record<keyof PayExtras, string>>({
    allowance: toText(n.extras.allowance),
    incentives: toText(n.extras.incentives),
    miscEarning: toText(n.extras.miscEarning),
    miscDeduction: toText(n.extras.miscDeduction),
  });
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function save(field: keyof PayExtras) {
    const value = typed[field];
    if (value === toText(n.extras[field])) return; // nothing changed
    setMessage(null);
    startTransition(async () => {
      const result = await saveExtraAction(data.staffId, data.from, field, value);
      setMessage(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
    });
  }

  /** A typed amount: a box while open, the amount when closed */
  const extra = (field: keyof PayExtras) =>
    data.closed ? (
      formatPeso(n.extras[field])
    ) : (
      <input
        className={`${styles.amountInput} no-print`}
        inputMode="decimal"
        autoComplete="off"
        placeholder="0.00"
        aria-label={EXTRA_LABEL[field]}
        disabled={pending}
        value={typed[field]}
        onChange={(e) => setTyped((t) => ({ ...t, [field]: moneyTyping(e.target.value) }))}
        onBlur={() => save(field)}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
      />
    );

  // Earnings and deductions side by side, row by row (like the sample)
  const rows: SheetRow[] = [
    [basicPayLabel(n.perMonth), formatPeso(n.basic), "SSS", formatPeso(n.sss)],
    ["Overtime", formatPeso(n.overtimeWithRest), "PAGIBIG", formatPeso(n.pagibig)],
    ["Holiday Pay", "", "PHILHEALTH", formatPeso(n.philhealth)],
    [<Indent key="r">Regular</Indent>, formatPeso(n.holidayRegular), "", ""],
    [<Indent key="s">Special</Indent>, formatPeso(n.holidaySpecial), "", ""],
    ["Other Earnings", "", "Attendance Deductions", ""],
    ["Allowance", extra("allowance"), "Absences", formatPeso(n.absences)],
    ["Incentives", extra("incentives"), "Tardiness", formatPeso(n.tardiness)],
    ["Misc.", extra("miscEarning"), "Misc.", extra("miscDeduction")],
  ];

  const printBlocked = !data.closed ? "Close the cut-off to print." : data.inFinalPay ? `${IN_FINAL_PAY_NOTE}.` : null;

  // Above the payslip on wide screens; a tag in the bar under 760px (DocumentDialog)
  const notes: { tag: string; text: React.ReactNode }[] = [];
  if (!data.closed) {
    notes.push({
      tag: "Not final",
      text: (
        <>
          Not final: these numbers can change until the cut-off is closed. Type Allowance, Incentives and Misc. in the
          boxes; each saves when you leave the box.
          {data.notMarked > 0 &&
            ` ${data.notMarked} ${data.notMarked === 1 ? "day still says" : "days still say"} Not marked and ${data.notMarked === 1 ? "isn't" : "aren't"} deducted yet.`}
        </>
      ),
    });
  }
  if (data.currentPayNote) {
    notes.push({
      tag: "Note",
      text: "This cut-off was closed before pay info was saved with it, so it uses the current pay info.",
    });
  }

  return (
    <DocumentDialog
      label={`Payslip: ${data.fullName}`}
      printBlocked={printBlocked}
      printNow={printNow}
      onClose={onClose}
      notes={notes}
    >
      {message && (
        <p className={`${message.ok ? styles.done : styles.error} no-print`} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}

      <PayslipSheet
        company={company}
        titleLabel="Payslip for the period:"
        titleDate={data.payDate}
        fullName={data.fullName}
        position={data.position}
        monthly={n.monthly}
        rightLabel="Payroll Cut-off"
        rightValue={data.cutoffText}
        rows={rows}
        totalPay={n.totalPay}
        totalDeductions={n.totalDeductions}
      />
    </DocumentDialog>
  );
}
