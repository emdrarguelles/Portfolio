// The cafe's and restaurant's test data (and the laundry's again), on three
// different days: a Tuesday, New Year's Day and a leap day.
import { readdirSync, readFileSync } from "node:fs";
import { resetDemo } from "@/lib/data/demo";
import { readSales } from "@/lib/data/sales";
import { readInventory } from "@/lib/data/inventory";
import { readItemsFile } from "@/lib/data/items";
import { DEMO_STORIES } from "@/lib/demo-stories";
import { DEMO_SHOPS, type DemoShopType } from "@/lib/demo-shops";
import { getShopToday } from "@/lib/date";
import { ok } from "@/tests/helpers/story";

process.env.DEMO_MODE = "1";
process.env.DEMO_PIN = "2468";
const D = process.env.DATA_DIR!;
const runs: [DemoShopType, string][] = [
  ["cafe", "2026-12-22T06:30:00Z"],
  ["restaurant", "2026-12-22T06:30:00Z"],
  ["laundry", "2026-12-22T06:30:00Z"],
  ["cafe", "2027-01-01T06:30:00Z"],
  ["restaurant", "2028-02-29T06:30:00Z"],
];
for (const [shop, when] of runs) {
  const at = new Date(when);
  const label = `${shop}, ${when.slice(0, 10)}: `;
  const r = await resetDemo(shop, "testData", at);
  ok(label + "seeds", r.ok, r);
  const sales = await readSales(),
    inv = await readInventory(),
    items = (await readItemsFile()).items,
    story = DEMO_STORIES[shop];
  const days = new Set(sales.map((s) => getShopToday(new Date(s.createdAt)))).size;
  ok(label + "sales on 58+ days", days >= 58, days);
  ok(
    label + "no sale in the future",
    sales.every((s) => s.createdAt <= at.toISOString()),
  );
  ok(
    label + "only this shop's items",
    sales.every((s) => s.lines.every((l: any) => items.some((i) => i.id === l.itemId))),
  );
  const run = new Map<string, number>();
  let below = 0;
  for (const c of [...inv.changes].sort((a, b) => a.at.localeCompare(b.at))) {
    const k = c.branchId + c.productId,
      n = (run.get(k) ?? 0) + c.change;
    run.set(k, n);
    if (n < 0) below++;
  }
  ok(label + "stock never below zero", below === 0, below);
  ok(
    label + "the low products are at the planned number",
    story.low.every((l) => run.get(l.branchId + inv.products[l.product].id) === l.pieces),
    story.low.map((l) => run.get(l.branchId + inv.products[l.product].id)),
  );
  const low = inv.products.flatMap((q, i) =>
    [1, 2].filter((b) => run.get(b + q.id)! <= DEMO_SHOPS[shop].products[i].lowAt[b]),
  ).length;
  ok(label + "exactly 3 low", low === 3, low);
  const text = readdirSync(D).map((n) => readFileSync(D + "/" + n, "utf8"));
  const req = JSON.parse(readFileSync(D + "/requests.json", "utf8"));
  const list = Array.isArray(req) ? req : req.requests;
  ok(label + "4 requests pending", list.filter((q: any) => q.status === "waiting").length === 4);
  if (shop !== "laundry") {
    const m = text
      .join("\n")
      .match(
        /.{0,30}(laundry|detergent|rewash|unwashed|per load|loads|hanger|fabric|napkins and table|towels).{0,30}/i,
      );
    ok(label + "no laundry words in the data", !m, m?.[0]);
  }
  const used = new Set(sales.flatMap((s) => s.lines.map((l: any) => l.itemId)));
  if (shop !== "laundry")
    ok(
      label + "every item on the menu has sold",
      items.every((i) => used.has(i.id)),
      items.filter((i) => !used.has(i.id)).map((i) => i.id),
    );
}
