// PayslipSheet: the printed payslip, as on the developer's sample payslips.
// Company header (CompanyHeader), a title line ("Payslip for the period:
// May 15, 2026"), Name / Position | Monthly Rate / one more line,
// EARNINGS | DEDUCTIONS side by side, Total Pay | Total Deductions, then the
// hand-signed blocks (Signatures). Used by Payroll → Cut-off payslips and
// Documents (13th Month, Last Payslip). No hooks: works inside client parents.
// On narrow screens the whole sheet shrinks to fit (FitToWidth); print unchanged.
import Image from "next/image";
import { SHOP_BRAND } from "@/lib/brand";
import type { Company } from "@/lib/company";
import type { DocPayslipNumbers } from "@/lib/documents";
import { formatPeso } from "@/lib/format";
import { basicPayLabel } from "@/lib/payslip";
import FitToWidth from "./FitToWidth";
import styles from "./documents.module.css";

/** One printed row: earning label, earning amount, deduction label, deduction amount */
export type SheetRow = [React.ReactNode, React.ReactNode, React.ReactNode, React.ReactNode];

/** An indented label (Regular / Special under Holiday Pay) */
export function Indent({ children }: { children: React.ReactNode }) {
  return <span className={styles.indent}>{children}</span>;
}

/** Logo left; company name, TIN and address right (data/company.json) */
export function CompanyHeader({ company }: { company: Company | null }) {
  return (
    <header className={styles.head}>
      <Image src={company?.logo ?? SHOP_BRAND.logo} alt="" width={150} height={150} className={styles.logo} />
      {company ? (
        <div className={styles.company}>
          <p className={styles.companyName}>{company.name}</p>
          <p>TIN: {company.tin}</p>
          <p className={styles.address}>
            {company.address.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </p>
        </div>
      ) : (
        <p className={`${styles.error} no-print`}>
          Company details are missing. Add them under Settings → Business Details.
        </p>
      )}
    </header>
  );
}

/** "Prepared and Authorized by" (the signatories) and the employee's acknowledgment; signed by hand */
export function Signatures({
  company,
  fullName,
  ackText,
}: {
  company: Company | null;
  fullName: string;
  ackText: string;
}) {
  return (
    <div className={styles.signs}>
      <p>Prepared and Authorized by:</p>
      <div className={styles.signRow}>
        {(company?.signatories ?? ["", ""]).map((name, i) => (
          <div key={i} className={styles.signBlock}>
            <span className={styles.signName}>{name}</span>
            <span>(Signature over Printed Name)</span>
          </div>
        ))}
      </div>

      <p className={styles.ackTitle}>Employee Acknowledgment:</p>
      <p className={styles.ackText}>{ackText}</p>
      <div className={styles.ackRow}>
        <div className={styles.signBlock}>
          <span className={styles.signName}>{fullName}</span>
          <span>(Signature over Printed Name and Date)</span>
        </div>
        <span className={styles.dateLine}>
          Date: <span className={styles.blank} />
        </span>
      </div>
    </div>
  );
}

export const PAYSLIP_ACK = "I acknowledge receipt of this payslip and agree to the accuracy of the above:";

type PayslipSheetProps = {
  company: Company | null;
  /** "Payslip for the period:" */
  titleLabel: string;
  /** "May 15, 2026" */
  titleDate: string;
  fullName: string;
  position: string;
  monthly: number;
  /** The line under Monthly Rate: "Payroll Cut-off" / "13th month released on" */
  rightLabel: string;
  rightValue: string;
  rows: SheetRow[];
  totalPay: number;
  totalDeductions: number;
};

export default function PayslipSheet(props: PayslipSheetProps) {
  const { company, fullName } = props;
  return (
    <FitToWidth>
      <article className={`${styles.sheet} print-area`}>
        <CompanyHeader company={company} />

        <p className={styles.period}>
          {props.titleLabel} <strong>{props.titleDate}</strong>
        </p>

        <div className={styles.info}>
          <dl>
            <dt>Name:</dt>
            <dd>{fullName}</dd>
            <dt>Position:</dt>
            <dd>{props.position}</dd>
          </dl>
          <dl>
            <dt>Monthly Rate</dt>
            <dd className={styles.right}>{formatPeso(props.monthly)}</dd>
            <dt>{props.rightLabel}</dt>
            <dd className={styles.right}>{props.rightValue}</dd>
          </dl>
        </div>

        <table className={styles.lines}>
          <thead>
            <tr>
              <th colSpan={2}>EARNINGS</th>
              <th colSpan={2}>DEDUCTIONS</th>
            </tr>
          </thead>
          <tbody>
            {props.rows.map(([eLabel, eAmount, dLabel, dAmount], i) => (
              <tr key={i}>
                <td>{eLabel}</td>
                <td className={styles.earnAmount}>{eAmount}</td>
                <td className={styles.dedLabel}>{dLabel}</td>
                <td className={styles.right}>{dAmount}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Total Pay</td>
              <td className={styles.earnAmount}>{formatPeso(props.totalPay)}</td>
              <td className={styles.dedLabel}>Total Deductions</td>
              <td className={styles.right}>{formatPeso(props.totalDeductions)}</td>
            </tr>
          </tfoot>
        </table>

        <Signatures company={company} fullName={fullName} ackText={PAYSLIP_ACK} />
      </article>
    </FitToWidth>
  );
}

/**
 * Rows for a Documents payslip (13th month, final pay): the fixed earnings,
 * then every Other Earnings line; the deductions beside them as on the
 * Cut-off payslip. The shorter column is padded so both line up.
 */
export function docPayslipRows(n: DocPayslipNumbers): SheetRow[] {
  const peso = formatPeso;
  const earnings: [React.ReactNode, React.ReactNode][] = [
    [basicPayLabel(n.perMonth), peso(n.basic)],
    ["Overtime", peso(n.overtime)],
    ["Holiday Pay", ""],
    [<Indent key="r">Regular</Indent>, peso(n.holidayRegular)],
    [<Indent key="s">Special</Indent>, peso(n.holidaySpecial)],
    ["Other Earnings", ""],
    ...n.other.map((o): [string, string] => [o.label, peso(o.amount)]),
  ];
  const deductions: [React.ReactNode, React.ReactNode][] = [
    ["SSS", peso(n.sss)],
    ["PAGIBIG", peso(n.pagibig)],
    ["PHILHEALTH", peso(n.philhealth)],
    ["", ""],
    ["", ""],
    ["Attendance Deductions", ""],
    ["Absences", peso(n.absences)],
    ["Tardiness", peso(n.tardiness)],
    ["Misc.", peso(n.miscDeduction)],
  ];
  const length = Math.max(earnings.length, deductions.length);
  return Array.from({ length }, (_, i) => {
    const [eLabel, eAmount] = earnings[i] ?? ["", ""];
    const [dLabel, dAmount] = deductions[i] ?? ["", ""];
    return [eLabel, eAmount, dLabel, dAmount];
  });
}
