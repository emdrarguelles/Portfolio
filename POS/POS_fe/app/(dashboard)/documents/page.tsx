// /documents (server): Documents, managers only (the layout checks; this
// checks too). One page with a "Document type" dropdown (?type=…, default
// 13th Month; developer, 2026-12-03, instead of tabs):
//   13th Month   — one 13th-month payslip per person per year (?year=…)
//   Last Payslip — one final-pay payslip per person (someone leaving)
// COE and Employment Contract get added to the list when each is built.
// Each type draws its own section (_components/*Section.tsx).
import { requireManager } from "@/lib/auth";
import { readCompany } from "@/lib/data/company";
import { getShopToday } from "@/lib/date";
import type { RawSearchParams } from "@/lib/date-range";
import { pickDocType } from "@/lib/documents";
import LastPayslipSection from "./_components/LastPayslipSection";
import ThirteenthSection from "./_components/ThirteenthSection";
import TypePicker from "./_components/TypePicker";
import styles from "./_components/documents.module.css";

export const metadata = { title: "Documents" };

type PageProps = { searchParams: Promise<RawSearchParams> };

export default async function DocumentsPage({ searchParams }: PageProps) {
  await requireManager();
  const params = await searchParams;
  const type = pickDocType(params.type);
  const today = getShopToday();
  const company = await readCompany();

  return (
    <div className={styles.page}>
      <TypePicker value={type} />
      {type === "13th-month" ? (
        <ThirteenthSection rawYear={params.year} today={today} company={company} />
      ) : (
        <LastPayslipSection today={today} company={company} />
      )}
    </div>
  );
}
