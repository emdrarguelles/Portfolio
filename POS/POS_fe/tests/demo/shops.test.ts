// The demo's types of shop: menus, icons, resetting, and refusing outside the demo.
import { ok } from "@/tests/helpers/story";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { DEMO_SHOPS, DEMO_SHOP_TYPES, demoResetProblem, isDemoShopType } from "@/lib/demo-shops";
import { SHOP_BRAND } from "@/lib/brand";
import { checkItemDraft, checkStepsDraft, visibleCatalog } from "@/lib/items";
import { buildSale } from "@/lib/cart";
import { usesForLines } from "@/lib/inventory";

const R = process.env.POS_ROOT!,
  D = process.env.DATA_DIR!;
for (const t of DEMO_SHOP_TYPES) {
  const s = DEMO_SHOPS[t];
  ok(
    `${t}: headers pass the Items page's own check`,
    checkStepsDraft(
      s.steps.map((x) => ({ hidden: false, linkable: false, ...x })),
      s.steps,
    ).ok,
  );
  const bad = s.catalog.flatMap((i) => {
    const r = checkItemDraft(
      { ...i, options: i.options.map((o) => ({ ...o, price: String(o.price), hidden: false })) },
      s.catalog,
      i.id,
      s.steps,
    );
    return r.ok ? [] : [`${i.id}: ${r.error}`];
  });
  ok(`${t}: every item passes the Items page's own check`, bad.length === 0, bad);
  ok(`${t}: item ids unique`, new Set(s.catalog.map((i) => i.id)).size === s.catalog.length);
  ok(
    `${t}: both logo files exist`,
    [s.brand.logo, s.brand.receiptLogo].every((f) => existsSync(path.join(R, "public", f))),
  );
}
const tile = readFileSync(path.join(R, "app/(register)/register/_components/catalog/ItemTile.tsx"), "utf8");
const noIcon = ["cafe", "restaurant"]
  .flatMap((t) => DEMO_SHOPS[t as "cafe"].catalog.map((i) => i.id))
  .filter((id) => !new RegExp(`^  "?${id}"?: `, "m").test(tile));
ok("every cafe / restaurant item has its own icon", noIcon.length === 0, noIcon);
ok(
  "refused: unknown shop, unknown start",
  demoResetProblem("bakery", "empty") === "Pick the type of shop." &&
    demoResetProblem("cafe", "x") === "Pick Test data or Empty." &&
    !isDemoShopType("toString"),
);
ok(
  "allowed",
  demoResetProblem("cafe", "empty") === null &&
    demoResetProblem("cafe", "testData") === null &&
    demoResetProblem("laundry", "testData") === null,
);

const { resetDemo, seedDemoIfEmpty } = await import("@/lib/data/demo");
const { readBrand, readDemoShop, saveDemoShop } = await import("@/lib/data/demo-shop");
const { readItemsFile, readSellableCatalog, startItems } = await import("@/lib/data/items");
const { readInventory } = await import("@/lib/data/inventory");
const { readReceiptHeader } = await import("@/lib/data/receipt-settings");
const { readCompany } = await import("@/lib/data/company");
const { readSales } = await import("@/lib/data/sales");
const { readPaymentMethods } = await import("@/lib/data/payment-methods");

// The shop's own copy (no DEMO_MODE)
delete process.env.DEMO_MODE;
ok(
  "not the demo: reset refused, nothing written",
  !(await resetDemo("cafe", "empty")).ok && readdirSync(D).length === 0,
);
ok("not the demo: always The Laundry Butler", (await readBrand()) === SHOP_BRAND);
let threw = false;
try {
  await saveDemoShop("cafe");
} catch {
  threw = true;
}
ok("not the demo: type of shop can't be saved", threw && readdirSync(D).length === 0);

process.env.DEMO_MODE = "1";
process.env.DEMO_PIN = "2468";
const first = await seedDemoIfEmpty();
ok(
  "first start: laundry with test data, as before",
  first.ok && (await readDemoShop()) === "laundry" && (await readSales()).length > 300,
  first,
);
ok(
  "laundry: old menu, no items file needed",
  (await readItemsFile()).items.length === 17 && (await readItemsFile()).steps[0].label === "Services",
);
const before = (await readSales()).length;
ok(
  "a bad choice is refused BEFORE anything is deleted",
  !(await resetDemo("bakery" as never, "empty")).ok && (await readSales()).length === before,
);

for (const [t, name] of [
  ["cafe", "The Coffee Butler"],
  ["restaurant", "The Hungry Butler"],
] as const) {
  const r = await resetDemo(t, "empty");
  ok(`${t}: reset works`, r.ok, r);
  const s = DEMO_SHOPS[t];
  const file = await readItemsFile();
  ok(
    `${t}: its own menu and headers`,
    file.items.length === s.catalog.length &&
      file.steps.map((x) => x.label).join() === s.steps.map((x) => x.label).join(),
  );
  ok(`${t}: starts with no sales`, (await readSales()).length === 0);
  const h = await readReceiptHeader();
  ok(
    `${t}: brand, receipt and payslip agree`,
    (await readBrand()).name === name &&
      h.businessName === name &&
      h.logo === s.brand.receiptLogo &&
      (await readCompany())!.logo === s.brand.logo,
  );
  const inv = await readInventory();
  ok(
    `${t}: products in stock, every link saved`,
    inv.products.length === s.products.length && inv.links.reduce((n, l) => n + l.uses.length, 0) === s.links.length,
  );
  const cat = await readSellableCatalog();
  const lines =
    t === "cafe"
      ? [
          { itemId: "latte", optionId: "iced-16oz", qty: 2, staff: null },
          { itemId: "take-out", optionId: "regular", qty: 1, staff: null },
        ]
      : [
          { itemId: "canned-soda", optionId: "cola", qty: 2, staff: null },
          { itemId: "delivery", optionId: "up-to-3-km", qty: 1, staff: null },
        ];
  const input = { lines, method: "Cash", cashReceived: 500, discount: null, notes: "" };
  const sale = buildSale(input, cat, [], await readPaymentMethods());
  ok(`${t}: a sale goes through at the right price`, sale.ok && sale.sale.total === (t === "cafe" ? 280 : 160), sale);
  if (sale.ok)
    ok(
      `${t}: it takes the right stock`,
      usesForLines(sale.sale.lines as never, inv.links)
        .map((u) => u.pieces)
        .join() === (t === "cafe" ? "2,2" : "2"),
    );
  const both = buildSale(
    { ...input, lines: [...lines, { itemId: "dine-in", optionId: "regular", qty: 1, staff: null }] },
    cat,
    [],
    await readPaymentMethods(),
  );
  ok(`${t}: two order types refused`, !both.ok && /order type|per order|one/i.test(both.error), both);
  ok(`${t}: shows on the Register`, visibleCatalog(cat).length === s.catalog.length);
}
threw = false;
try {
  await startItems([], []);
} catch {
  threw = true;
}
ok("a menu is never overwritten", threw);
const back = await resetDemo("laundry", "testData");
ok(
  "back to laundry: name, menu, test data",
  back.ok &&
    (await readBrand()).name === "The Laundry Butler" &&
    (await readItemsFile()).items.length === 17 &&
    (await readSales()).length > 300,
  back,
);
{
  const c = await readPaymentMethods();
  void c;
}
