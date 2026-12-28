// Inventory: headers ticked "Link to products", and the stock a sale takes.
import { ok } from "@/tests/helpers/story";
import {
  checkStepsDraft,
  linkableStepIds,
  SEED_STEPS,
  stepsChanges,
  withStepDefaults,
  type CatalogItem,
} from "@/lib/items";
import { checkOptionLink, isAddOnsHeader, usesForLines, type InventoryData } from "@/lib/inventory";

ok(
  "Add-ons name rule still shared",
  isAddOnsHeader("Add-ons") && isAddOnsHeader("Addon") && isAddOnsHeader("add ons") && !isAddOnsHeader("Services"),
);
const steps = withStepDefaults(SEED_STEPS.map(({ linkable: _l, ...s }) => s));
ok("default: only the Add-ons header ticked", [...linkableStepIds(steps)].join() === "3");
ok(
  "a saved tick is kept, either way",
  [
    ...linkableStepIds([
      { id: 1, label: "Services", linkable: true },
      { id: 3, label: "Add-ons", linkable: false },
    ]),
  ].join() === "1",
);
ok("one-per-order default unchanged", withStepDefaults([{ id: 2, label: "Options" }])[0].onePerOrder === true);
const draft = steps.map((s) => ({
  id: s.id,
  label: s.label,
  hidden: false,
  onePerOrder: Boolean(s.onePerOrder),
  linkable: s.id === 1 || s.id === 3,
}));
const saved = checkStepsDraft(draft, steps);
ok("headers save keeps the tick", saved.ok && [...linkableStepIds(saved.steps)].join() === "1,3");
ok(
  "headers without the tick refused (reload)",
  !checkStepsDraft(
    draft.map(({ linkable: _l, ...d }) => d),
    steps,
  ).ok,
);
ok("history line", saved.ok && stepsChanges(steps, saved.steps).includes("Services: link to products on"));
ok(
  "no history line when the default is saved as is",
  saved.ok && !stepsChanges(steps, saved.steps).some((l) => l.startsWith("Add-ons: link")),
);
const opt = (id: string) => ({ id, label: id, price: 10, unit: "load" as const });
const catalog = [
  { id: "wash", name: "Wash", step: 1, needsStaff: false, options: [opt("reg")] },
  { id: "soap", name: "Soap", step: 3, needsStaff: false, options: [opt("a")] },
] as unknown as CatalogItem[];
const data: InventoryData = {
  products: [{ id: "p1", sku: "INV-0001", name: "Ariel", variant: "", cost: 5 } as InventoryData["products"][number]],
  links: [{ itemId: "wash", optionId: "reg", uses: [{ productId: "p1", pieces: 1 }] }],
  changes: [],
};
const use = [{ productId: "p1", pieces: "1" }];
ok("link under a ticked header saves", checkOptionLink("soap", "a", use, catalog, data, steps).ok);
const refused = checkOptionLink("wash", "reg", use, catalog, data, steps);
ok(
  "link under an unticked header refused, says what to do",
  !refused.ok &&
    refused.error === "This item's header isn't set to Link to products. Tick it on Items → headers first.",
);
ok(
  "clearing an old link under an unticked header allowed",
  checkOptionLink("wash", "reg", [], catalog, data, steps).ok,
);
ok(
  "old links still take stock at a sale",
  usesForLines([{ itemId: "wash", optionId: "reg", qty: 2 }], data.links).some(
    (u) => u.productId === "p1" && u.pieces === 2,
  ),
);
