// /settings/branches (server): the shop's branches (name, optional address
// printed on slips, hidden) and which branch THIS tablet is (a cookie on
// the tablet; each tablet picks its own). Managers only (the layout checks;
// this checks too). Rules: lib/branches.ts; store and cookie:
// lib/data/branches.ts (data/branches.json).
import { connection } from "next/server";
import { requireManager } from "@/lib/auth";
import { readBranchesFile, readTabletBranch } from "@/lib/data/branches";
import { readBusinessDetails } from "@/lib/data/company";
import { formatDateTime } from "@/lib/date";
import BranchesForm from "../_components/BranchesForm";

export const metadata = { title: "Branches" };

export default async function BranchesPage() {
  await connection();
  await requireManager();
  const [{ branches, history }, tablet, { details }] = await Promise.all([
    readBranchesFile(),
    readTabletBranch(),
    readBusinessDetails(),
  ]);
  // Newest first
  const lines = history
    .slice()
    .reverse()
    .map((e) => `${formatDateTime(e.at)}, ${e.by.name}: ${e.changes.join("; ")}`);
  return (
    <BranchesForm
      branches={branches}
      tabletBranchId={tablet?.id ?? null}
      businessAddress={details.address}
      history={lines}
    />
  );
}
