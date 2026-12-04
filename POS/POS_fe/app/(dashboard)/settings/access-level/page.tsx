// /settings/access-level (server): who may do what. One row per thing only a Super
// Admin could do before 2026-12-04, one tick column per role. Super Admin
// always has every row; the Super Admin ticks rows for Branch Supervisor and
// Laundry Attendant. Super Admin only (the layout checks; this checks too).
// Rules: lib/permissions.ts; store: lib/data/permissions.ts.
import { connection } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { readPermissionsFile } from "@/lib/data/permissions";
import { formatDateTime } from "@/lib/date";
import AccessLevelForm from "../_components/AccessLevelForm";

export const metadata = { title: "Access Level" };

export default async function AccessLevelPage() {
  await connection();
  await requireAdmin();
  const { grants, history } = await readPermissionsFile();
  // Newest first
  const lines = history
    .slice()
    .reverse()
    .map((e) => `${formatDateTime(e.at)}, ${e.by.name}: ${e.changes.join("; ")}`);
  return <AccessLevelForm grants={grants} history={lines} />;
}
