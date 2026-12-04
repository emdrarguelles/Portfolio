// LastPayslipSection (server): Documents, type "Last Payslip" (the final
// pay of someone leaving; the printed payslip still says "final pay"). One
// row per person with pay info, deactivated staff included; one each. It
// can include that person's last closed cut-off (its payslip numbers copied
// as closed), plus pro-rated 13th month lines, unused SIL (days × daily
// rate) and a Misc. deduction. The included cut-off's own payslip then
// can't be printed under Payroll → Cut-off (no double pay). If that cut-off
// is reopened, it drops out (and printing stops) until closed again.
// Rules: lib/documents.ts. Saved: data/documents.json.
import type { DocPayslipData } from "@/components/documents/DocPayslipDialog";
import type { Company } from "@/lib/company";
import { documentPeople, finalPayCutoffs, readDocuments } from "@/lib/data/documents";
import { formatLongDay, formatShortDay } from "@/lib/date";
import { finalPayNumbers } from "@/lib/documents";
import { formatPeso } from "@/lib/format";
import type { Cutoff } from "@/lib/payroll";
import { savedText } from "./doc-text";
import FinalPayTable, { type FinalPayRow } from "./FinalPayTable";
import styles from "./documents.module.css";

/** "Apr 26 – May 10, 2026" */
const cutoffLabel = (c: Cutoff) => `${formatShortDay(c.from)} – ${formatShortDay(c.to)}, ${c.to.slice(0, 4)}`;

type LastPayslipSectionProps = { today: string; company: Company | null };

export default async function LastPayslipSection({ today, company }: LastPayslipSectionProps) {
  const [people, documents] = await Promise.all([documentPeople(), readDocuments()]);

  const rows: FinalPayRow[] = await Promise.all(
    people.map(async (p): Promise<FinalPayRow> => {
      const cutoffs = await finalPayCutoffs(p);
      const doc = documents.finalPay.find((d) => d.staffId === p.id) ?? null;
      const picked = doc?.cutoffFrom ? cutoffs.find((c) => c.closure.from === doc.cutoffFrom) : undefined;
      const reopened = doc?.cutoffFrom != null && !picked;
      // The picked cut-off's saved pay info, else the current one
      const pay = picked?.pay ?? p.pay;
      const numbers = doc && finalPayNumbers(doc, picked?.numbers ?? null, pay.monthlyRate, formatPeso);
      const pickedLabel = doc?.cutoffFrom
        ? cutoffLabel(picked?.closure ?? { from: doc.cutoffFrom, to: doc.cutoffFrom })
        : null;
      const reopenedNote = reopened
        ? `The cut-off in this last payslip (${pickedLabel}) was reopened, so its pay isn't included. Close it again under Payroll → Cut-off to print.`
        : null;
      const payslip: DocPayslipData | null =
        doc &&
        numbers && {
          fullName: pay.fullName,
          position: pay.position,
          monthly: pay.monthlyRate,
          titleLabel: "Payslip for final pay on:",
          titleDate: formatLongDay(doc.releaseDate),
          rightLabel: "Final pay released on",
          rightValue: formatLongDay(doc.releaseDate),
          numbers,
          notes: reopenedNote ? [reopenedNote] : [],
          printBlocked: reopened ? "Its cut-off was reopened. Close it again to print" : null,
        };
      return {
        staffId: p.id,
        name: p.name,
        active: p.active,
        currentRate: p.pay.monthlyRate,
        cutoffs: cutoffs.map((c) => ({
          from: c.closure.from,
          label: cutoffLabel(c.closure),
          numbers: c.numbers,
          monthly: c.pay.monthlyRate,
        })),
        doc: doc && {
          releaseDate: doc.releaseDate,
          cutoffFrom: doc.cutoffFrom,
          lines: doc.lines,
          silDays: doc.silDays,
          miscDeduction: doc.miscDeduction,
        },
        releaseText: doc ? formatLongDay(doc.releaseDate) : "",
        cutoffText: !doc ? "" : !pickedLabel ? "None" : reopened ? `${pickedLabel} (reopened)` : pickedLabel,
        pickedLabel,
        reopened,
        total: numbers?.totalPay ?? null,
        savedText: doc ? savedText(doc) : "",
        payslip,
      };
    }),
  );

  return (
    <section className={styles.section} aria-label="Last payslip">
      <h2 className={styles.title}>Last payslip</h2>
      <p className={styles.hint}>
        One last payslip per person, for someone leaving (it prints as their final pay). It can include their last
        closed cut-off: that cut-off&apos;s pay is copied in exactly as it was closed, and its own payslip under Payroll →
        Cut-off can then no longer be printed, so it isn&apos;t paid twice. Pick it only if that pay hasn&apos;t been given
        yet. Add pro-rated 13th month lines (rate × months ÷ 12), unused Service Incentive Leave (SIL) days, paid at the
        daily rate (monthly rate × 12 ÷ 313), and any amount to deduct.
      </p>
      <FinalPayTable rows={rows} today={today} company={company} />
    </section>
  );
}
