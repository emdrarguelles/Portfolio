// GET /inventory/export?branch=<id>|all
//
// Inventory CSV: the same rows as the page (stock per product, in pieces; All
// branches adds a Branch column, one row per branch). Everyone signed in;
// cost and stock value only with the Inventory tick or for a Super Admin.
import type { NextRequest } from "next/server";
import { staffForAction } from "@/lib/auth";
import { branchIdsFor, branchViewLabel } from "@/lib/branch-view";
import { readBranchView } from "@/lib/data/branches";
import { readInventory } from "@/lib/data/inventory";
import { readGrants } from "@/lib/data/permissions";
import { getShopToday } from "@/lib/date";
import { stockRows } from "@/lib/inventory";
import { can } from "@/lib/permissions";
import { toCsv } from "@/lib/transactions";

export async function GET(request: NextRequest) {
  const me = await staffForAction();
  if (!me) return new Response("Sign in to download the inventory.", { status: 403 });
  const raw = Object.fromEntries(request.nextUrl.searchParams);
  const shown = await readBranchView(raw.branch, me);
  const branch = shown.view;
  if (branch === null) return new Response("This tablet has no branch yet.", { status: 400 });
  const all = branch === "all";
  const manage = can(me, await readGrants(), "inventory");
  const rows = stockRows(await readInventory(), branchIdsFor(branch, shown.branches, []), manage);

  const csv = toCsv([
    [
      "SKU",
      "Name",
      "Variant",
      ...(all ? ["Branch"] : []),
      "In stock (pcs)",
      "Low at (pcs)",
      "Low",
      ...(manage ? ["Cost per piece", "Stock value", "Hidden"] : []),
    ],
    ...rows.map((r) => [
      r.product.sku,
      r.product.name,
      r.product.variant,
      ...(all ? [branchViewLabel(r.branchId, shown.branches)] : []),
      r.stock,
      r.lowAt,
      r.low ? "Yes" : "No",
      ...(manage ? [r.product.cost, r.value, r.product.hidden ? "Yes" : "No"] : []),
    ]),
  ]);

  const day = getShopToday();
  return new Response(`﻿${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="inventory-${all ? "all-branches" : `branch-${branch}`}-${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
