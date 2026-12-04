// /settings/business-details (server): the business details printed on
// payslips and documents, plus contact details. Managers only (the layout
// checks; this checks too). Rules: lib/company.ts; saved in
// data/company.json (lib/data/company.ts). The title and side nav come
// from settings/layout.tsx.
import { requireManager } from "@/lib/auth";
import { readBusinessDetails } from "@/lib/data/company";
import { formatDateTime } from "@/lib/date";
import BusinessDetailsForm from "../_components/BusinessDetailsForm";

export const metadata = { title: "Business Details" };

export default async function BusinessDetailsPage() {
  await requireManager();
  const { details, history } = await readBusinessDetails();
  // Newest first
  const lines = history
    .slice()
    .reverse()
    .map((e) => `${formatDateTime(e.at)}, ${e.by.name}: ${e.changes.join("; ")}`);
  return <BusinessDetailsForm details={details} history={lines} />;
}
