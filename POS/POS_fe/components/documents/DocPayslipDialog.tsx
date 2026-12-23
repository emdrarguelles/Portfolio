"use client";
// DocPayslipDialog (client): a saved Documents payslip (13th month, final
// pay) in the shared dialog and sheet. Read-only; the numbers come ready
// from the page (lib/documents.ts). Notes show above the payslip, never
// on paper.
import type { Company } from "@/lib/company";
import type { DocPayslipNumbers } from "@/lib/documents";
import DocumentDialog from "./DocumentDialog";
import PayslipSheet, { docPayslipRows } from "./PayslipSheet";
import styles from "./documents.module.css";

export type DocPayslipData = {
  fullName: string;
  position: string;
  monthly: number;
  /** "Payslip for 13th month pay on:" */
  titleLabel: string;
  /** "December 20, 2026" */
  titleDate: string;
  rightLabel: string;
  rightValue: string;
  numbers: DocPayslipNumbers;
  /** Shown above the payslip (not printed) */
  notes: string[];
  /** null = can print; otherwise why not */
  printBlocked: string | null;
};

type DocPayslipDialogProps = {
  data: DocPayslipData;
  company: Company | null;
  printNow: boolean;
  onClose: () => void;
};

export default function DocPayslipDialog({ data, company, printNow, onClose }: DocPayslipDialogProps) {
  const n = data.numbers;
  return (
    <DocumentDialog
      label={`Payslip: ${data.fullName}`}
      printBlocked={data.printBlocked}
      printNow={printNow}
      onClose={onClose}
    >
      {data.notes.map((note) => (
        <p key={note} className={`${styles.notFinal} no-print`}>
          {note}
        </p>
      ))}
      <PayslipSheet
        company={company}
        titleLabel={data.titleLabel}
        titleDate={data.titleDate}
        fullName={data.fullName}
        position={data.position}
        monthly={data.monthly}
        rightLabel={data.rightLabel}
        rightValue={data.rightValue}
        rows={docPayslipRows(n)}
        totalPay={n.totalPay}
        totalDeductions={n.totalDeductions}
      />
    </DocumentDialog>
  );
}
