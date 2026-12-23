// Each shop's own words; the laundry's are the original ones.
import { same as eq } from "@/tests/helpers/story";
import { SHOP_WORDS } from "@/lib/shop-words";
import { checkItemDraft } from "@/lib/items";
import { DEMO_SHOPS } from "@/lib/demo-shops";
import { grantsChanges } from "@/lib/permissions";
import { checkProduct } from "@/lib/inventory";
import { checkPayFields } from "@/lib/pay-info";
import { pickHomeBranch } from "@/lib/branches";
import { ROLE_LABEL } from "@/lib/staff-rules";
const err = (r: any) => r.error;
const none = { supervisor: [], attendant: [] } as any,
  some = { supervisor: [], attendant: ["dashboard"] } as any;
const item = (w?: any) =>
  err(
    checkItemDraft(
      {
        name: "Test",
        step: 1,
        needsStaff: false,
        options: [{ id: null, label: "", price: "1", unit: "each", hidden: false }],
      },
      [],
      null,
      DEMO_SHOPS.laundry.steps,
      w,
    ),
  );
eq(
  "laundry: product",
  err(checkProduct({ name: "" }, [])),
  "Enter the product's name (at least 2 letters), like Ariel.",
);
eq(
  "laundry: position",
  err(checkPayFields({ fullName: "Test Person", position: "" })),
  "Type the position (e.g. Laundry Attendant).",
);
eq(
  "laundry: home branch",
  err(pickHomeBranch(false, "", [])),
  "Pick a home branch. Branch Supervisors and Laundry Attendants work at one branch.",
);
eq("laundry: option", item(), 'Option 1: type its name (for example "Per Load").');
eq("laundry: access history", grantsChanges(none, some)[0].split(":")[0], "Laundry Attendant");
eq("laundry: roles", SHOP_WORDS.laundry.roleLabel, ROLE_LABEL);
eq("laundry: empty order", SHOP_WORDS.laundry.startWith, "a service");
for (const k of ["cafe", "restaurant"] as const) {
  const w = SHOP_WORDS[k];
  eq(
    `${k}: no laundry words`,
    /laundry|detergent|wash|service|fabric|ariel|load|drop-off/i.test(JSON.stringify(w)),
    false,
  );
  eq(`${k}: empty order`, w.startWith, "an item");
  eq(`${k}: role`, w.roleLabel.attendant, "Attendant");
  eq(`${k}: trading name`, w.tradingName, DEMO_SHOPS[k].brand.name);
  const has = (t: string) => DEMO_SHOPS[k].catalog.some((i) => i.name.toLowerCase().includes(t.toLowerCase()));
  eq(`${k}: searches find something`, [has(w.item), has(w.soldItem)], [true, true]);
  eq(
    `${k}: example product and option exist`,
    [
      DEMO_SHOPS[k].products.some((x) => x.name === w.product && x.variant === w.variant),
      DEMO_SHOPS[k].catalog.some((i) => i.options.some((o) => o.label === w.option)),
    ],
    [true, true],
  );
  eq(`${k}: option refusal`, item(w), `Option 1: type its name (for example "${w.option}").`);
}
// Through the stores: the demo's own words come back
process.env.DEMO_MODE = "1";
process.env.DEMO_PIN = "2468";
const { resetDemo } = await import("@/lib/data/demo");
const { addProduct } = await import("@/lib/data/inventory");
const { readShopWords } = await import("@/lib/data/demo-shop");
await resetDemo("cafe", "empty");
eq(
  "cafe store: product refusal",
  err(await addProduct({ name: "" })),
  "Enter the product's name (at least 2 letters), like Paper cup.",
);
delete process.env.DEMO_MODE;
eq("shop's own copy: laundry words", (await readShopWords()).position, "Laundry Attendant");
