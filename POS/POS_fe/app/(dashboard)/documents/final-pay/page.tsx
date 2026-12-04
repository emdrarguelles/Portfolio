// /documents/final-pay: the old Final Pay tab's address (tabs were replaced
// by the "Document type" dropdown, 2026-12-03). Sends you to Last Payslip.
import { redirect } from "next/navigation";

export default function FinalPayRedirect() {
  redirect("/documents?type=last-payslip");
}
