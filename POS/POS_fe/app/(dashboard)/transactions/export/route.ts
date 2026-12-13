// GET /transactions/export?tab=details|hourly|daily|monthly&branch=<id>|all&from=…&to=…[&receipt…]
//
// A Route Handler: returns a file instead of a page. It uses the same
// functions as the Transactions pages (lib/transactions.ts), so the
// download always matches what the table shows, across all pages.
//
// ("export" is a fixed folder name, so Next.js picks it before [period].)
import type { NextRequest } from "next/server";
import { NOT_TICKED_ERROR, staffWithPermission } from "@/lib/auth";
import { inBranchView } from "@/lib/branch-view";
import { readBranchView } from "@/lib/data/branches";
import { getSalesInRange } from "@/lib/data/sales";
import { readPaymentMethods } from "@/lib/data/payment-methods";
import { filterSales, parseTransactionParams, salesToCsv, summarizeSales, summaryToCsv } from "@/lib/transactions";
import type { SalesView } from "@/lib/types";

const TABS = ["details", "hourly", "daily", "monthly"] as const;
type Tab = (typeof TABS)[number];

export async function GET(request: NextRequest) {
  // Super Admin, or a role ticked for it. A route has no layout around it, so it checks for itself.
  const me = await staffWithPermission("transactionsCsv");
  if (!me) return new Response(NOT_TICKED_ERROR, { status: 403 });

  const raw = Object.fromEntries(request.nextUrl.searchParams);
  const tab = raw.tab as Tab;
  if (!TABS.includes(tab)) {
    return new Response("Unknown tab. Use details, hourly, daily or monthly.", { status: 400 });
  }

  const methods = await readPaymentMethods();
  const filters = parseTransactionParams(raw, undefined, methods);
  // Same branch as the page (?branch=<id>|all for Super Admin; Branch Supervisor: home branch)
  const branch = (await readBranchView(raw.branch, me)).view;
  if (branch === null) return new Response("This tablet has no branch yet.", { status: 400 });
  const inRange = (await getSalesInRange(filters.from, filters.to)).filter(inBranchView(branch));
  const csv =
    tab === "details"
      ? salesToCsv(filterSales(inRange, filters), branch === "all")
      : summaryToCsv(summarizeSales(inRange, tab as SalesView), tab as SalesView, methods);

  const filename = `transactions-${tab}-${branch === "all" ? "all-branches" : `branch-${branch}`}-${filters.from}_to_${filters.to}.csv`;
  // "﻿" at the start tells Excel the file is UTF-8 (so names like
  // "Señora" don't come out garbled).
  return new Response(`﻿${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
