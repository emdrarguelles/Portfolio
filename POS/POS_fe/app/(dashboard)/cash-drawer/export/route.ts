// GET /cash-drawer/export?type=cash-added|expenses&branch=<id>|all&from=…&to=…[&tab=all|cash|nonCash]
//
// CSV download of the Cash Drawer lists, managers only (like the
// Transactions CSV). It uses the same function as the page
// (getDrawerView), so the file matches what the lists show. Deleted
// entries are included, marked in the Status column.
import type { NextRequest } from "next/server";
import { NOT_TICKED_ERROR, staffWithPermission } from "@/lib/auth";
import { PAID_WITH_LABEL, type DrawerEntry } from "@/lib/cash-drawer";
import { readBranchView } from "@/lib/data/branches";
import { getDrawerView } from "@/lib/data/cash-drawer";
import { formatDateTime } from "@/lib/date";
import { parseDateRange } from "@/lib/date-range";
import { toCsv } from "@/lib/transactions";

const TYPES = ["cash-added", "expenses"] as const;
type ExportType = (typeof TYPES)[number];

function lastChange(e: DrawerEntry): string {
  const edit = e.edits[e.edits.length - 1];
  return edit ? `${formatDateTime(edit.at)} by ${edit.by.name}: ${edit.reason}` : "";
}

export async function GET(request: NextRequest) {
  const me = await staffWithPermission("drawerCsv");
  if (!me) return new Response(NOT_TICKED_ERROR, { status: 403 });

  const raw = Object.fromEntries(request.nextUrl.searchParams);
  const type = raw.type as ExportType;
  if (!TYPES.includes(type)) return new Response("Unknown list. Use cash-added or expenses.", { status: 400 });
  const { from, to } = parseDateRange(raw);
  const tab = raw.tab === "cash" || raw.tab === "nonCash" ? raw.tab : "all";

  // Same branch as the page; "all" adds a Branch column
  const shown = await readBranchView(raw.branch, me);
  const branch = shown.view;
  if (branch === null) return new Response("This tablet has no branch yet.", { status: 400 });
  const all = branch === "all";
  const { entries } = await getDrawerView(from, to, branch, shown.branches);
  const status = (e: DrawerEntry) => (e.deleted ? "Deleted" : "Counted");
  const deletedInfo = (e: DrawerEntry) =>
    e.deleted ? `${formatDateTime(e.deleted.at)} by ${e.deleted.by.name}: ${e.deleted.reason}` : "";

  const csv =
    type === "cash-added"
      ? toCsv([
          [
            "Date and time",
            "Amount",
            "Remarks",
            "Added by",
            "Status",
            "Deleted",
            "Last change",
            ...(all ? ["Branch"] : []),
          ],
          ...entries
            .filter((e) => e.kind === "cashAdded")
            .map((e) => [
              formatDateTime(e.at),
              e.amount,
              e.name,
              e.addedBy.name,
              status(e),
              deletedInfo(e),
              lastChange(e),
              ...(all ? [e.branchName] : []),
            ]),
        ])
      : toCsv([
          [
            "Date and time",
            "Expense",
            "Amount",
            "Paid with",
            "Added by",
            "Status",
            "Deleted",
            "Last change",
            ...(all ? ["Branch"] : []),
          ],
          ...entries
            .filter((e) => e.kind === "expense" && (tab === "all" || e.paidWith === tab))
            .map((e) => [
              formatDateTime(e.at),
              e.name,
              e.amount,
              PAID_WITH_LABEL[e.paidWith],
              e.addedBy.name,
              status(e),
              deletedInfo(e),
              lastChange(e),
              ...(all ? [e.branchName] : []),
            ]),
        ]);

  const where = all ? "all-branches" : `branch-${branch}`;
  const filename = `cash-drawer-${type}${type === "expenses" && tab !== "all" ? `-${tab}` : ""}-${where}-${from}_to_${to}.csv`;
  // A byte-order mark at the start tells Excel the file is UTF-8
  return new Response(`﻿${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
