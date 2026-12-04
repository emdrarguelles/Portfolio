// ThirteenthSection (server): Documents, type "13th Month". Pick a year
// (?year=…, default this year); one row per person with pay info,
// deactivated staff included. Each person gets one 13th-month payslip per
// year: a release date and pro-rated lines (monthly rate × months ÷ 12),
// printed in the payslip layout with everything else ₱0.00.
// Rules: lib/documents.ts. Saved: data/documents.json.
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { DocPayslipData } from "@/components/documents/DocPayslipDialog";
import type { Company } from "@/lib/company";
import { documentPeople, readDocuments } from "@/lib/data/documents";
import { formatLongDay } from "@/lib/date";
import { pickYear, thirteenthNumbers, YEAR_MIN } from "@/lib/documents";
import { formatPeso } from "@/lib/format";
import { linesText, savedText } from "./doc-text";
import ThirteenthTable, { type ThirteenthRow } from "./ThirteenthTable";
import styles from "./documents.module.css";

type ThirteenthSectionProps = { rawYear: unknown; today: string; company: Company | null };

export default async function ThirteenthSection({ rawYear, today, company }: ThirteenthSectionProps) {
  const thisYear = Number(today.slice(0, 4));
  const year = pickYear(rawYear, today);
  const [people, documents] = await Promise.all([documentPeople(), readDocuments()]);

  const rows: ThirteenthRow[] = people.map((p) => {
    const doc = documents.thirteenth.find((d) => d.staffId === p.id && d.year === year) ?? null;
    const numbers = doc && thirteenthNumbers(doc.lines, formatPeso);
    const payslip: DocPayslipData | null =
      doc &&
      numbers && {
        fullName: p.pay.fullName,
        position: p.pay.position,
        monthly: p.pay.monthlyRate,
        titleLabel: "Payslip for 13th month pay on:",
        titleDate: formatLongDay(doc.releaseDate),
        rightLabel: "13th month released on",
        rightValue: formatLongDay(doc.releaseDate),
        numbers,
        notes: [],
        printBlocked: null,
      };
    return {
      staffId: p.id,
      name: p.name,
      active: p.active,
      currentRate: p.pay.monthlyRate,
      doc: doc && { releaseDate: doc.releaseDate, lines: doc.lines },
      releaseText: doc ? formatLongDay(doc.releaseDate) : "",
      linesText: doc ? linesText(doc.lines) : "",
      total: numbers?.totalPay ?? null,
      savedText: doc ? savedText(doc) : "",
      payslip,
    };
  });

  const yearHref = (y: number) => `/documents?type=13th-month&year=${y}`;
  const canBack = year > YEAR_MIN;
  const canNext = year < thisYear + 1;

  return (
    <>
      <nav className={styles.picker} aria-label="Pick a year">
        {canBack ? (
          <Link className={styles.arrow} href={yearHref(year - 1)} aria-label="Earlier year">
            <ChevronLeft size={18} aria-hidden="true" />
          </Link>
        ) : (
          <span className={`${styles.arrow} ${styles.arrowOff}`} aria-hidden="true">
            <ChevronLeft size={18} />
          </span>
        )}
        <span className={styles.pickerLabel}>
          {year}
          {year === thisYear && <span className={styles.current}>This year</span>}
        </span>
        {canNext ? (
          <Link className={styles.arrow} href={yearHref(year + 1)} aria-label="Later year">
            <ChevronRight size={18} aria-hidden="true" />
          </Link>
        ) : (
          <span className={`${styles.arrow} ${styles.arrowOff}`} aria-hidden="true">
            <ChevronRight size={18} />
          </span>
        )}
      </nav>

      <section className={styles.section} aria-label={`13th month, ${year}`}>
        <h2 className={styles.title}>13th month pay, {year}</h2>
        <p className={styles.hint}>
          One 13th month payslip per person for the year. Each line is a monthly rate and the months paid at that rate;
          its amount is rate × months ÷ 12. If the rate changed during the year, use one line per rate (for example
          ₱15,000 for 3 months and ₱16,000 for 2 months). The payslip shows only these lines; everything else reads
          ₱0.00. Name and position come from Payroll → Pay info.
        </p>
        <ThirteenthTable rows={rows} year={year} today={today} company={company} />
      </section>
    </>
  );
}
