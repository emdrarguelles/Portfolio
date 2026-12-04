// /staff/schedules: moved to Payroll → Schedules (2026-12-03). Kept so old
// links and bookmarks still land in the right place.
import { redirect } from "next/navigation";

export default function OldSchedulesPage() {
  redirect("/payroll/schedules");
}
