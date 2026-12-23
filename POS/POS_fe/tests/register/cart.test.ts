// Selling: what an order costs, and which orders are refused.
//
// The example to copy for a new test. Three habits:
//   - call the rule the way the app does (buildSale is what checkout calls);
//   - work the expected number out by hand and write it down (225, not 75 * 3);
//   - test a refusal too, with the message staff would read.
import { describe, expect, test } from "vitest";
import { buildSale } from "@/lib/cart";
import type { CatalogItem } from "@/lib/items";

const menu: CatalogItem[] = [
  {
    id: "wash",
    name: "Wash",
    step: 1,
    needsStaff: true,
    options: [{ id: "kilo", label: "Per Kilo", price: 75, unit: "kilo" }],
  },
  {
    id: "soap",
    name: "Soap",
    step: 3,
    needsStaff: false,
    options: [{ id: "sachet", label: "Sachet", price: 15, unit: "each" }],
  },
  {
    id: "drop-off",
    name: "Drop-Off",
    step: 2,
    needsStaff: false,
    onePerOrder: true,
    options: [{ id: "regular", label: "Regular", price: 0, unit: "each" }],
  },
  {
    id: "self-service",
    name: "Self-Service",
    step: 2,
    needsStaff: false,
    onePerOrder: true,
    options: [{ id: "regular", label: "Regular", price: 0, unit: "each" }],
  },
];
const wash = (qty: number) => ({ itemId: "wash", optionId: "kilo", qty, staff: "Ana" });
const soap = (qty: number) => ({ itemId: "soap", optionId: "sachet", qty, staff: null });
const order = (changes: object) => ({
  lines: [wash(3)],
  discount: null,
  method: "Cash",
  cashReceived: 1000,
  notes: "",
  ...changes,
});

/** Sells it, or stops the test with the refusal */
function sell(changes: object) {
  const result = buildSale(order(changes), menu, ["Ana", "Ben"]);
  if (!result.ok) throw new Error(`Refused: ${result.error}`);
  return result.sale;
}
/** The message staff would read, or null if it was sold */
function refusal(changes: object) {
  const result = buildSale(order(changes), menu, ["Ana", "Ben"]);
  return result.ok ? null : result.error;
}

describe("what it costs", () => {
  test("adds up the lines and gives the change", () => {
    const sale = sell({ lines: [wash(3), soap(2)], cashReceived: 300 });
    expect(sale.total).toBe(255);
    expect(sale.change).toBe(45);
  });

  test("half a kilo is priced to the centavo", () => {
    expect(sell({ lines: [wash(6.5)] }).total).toBe(487.5);
  });

  test("a percent discount", () => {
    const sale = sell({ discount: { kind: "percent", value: 10 } });
    expect([sale.subtotal, sale.discount, sale.total]).toEqual([225, 22.5, 202.5]);
  });

  test("a peso discount", () => {
    expect(sell({ discount: { kind: "amount", value: 25 } }).total).toBe(200);
  });

  test("the price comes from the saved menu, not from the browser", () => {
    const cheap = { ...wash(3), unitPrice: 1, total: 3 };
    expect(sell({ lines: [cheap], total: 3 }).total).toBe(225);
  });
});

describe("what is refused", () => {
  test.each([
    ["no items", { lines: [] }, "Add at least one item."],
    ["not enough cash", { cashReceived: 224.99 }, "Cash received is less than the total."],
    ["nobody picked for an item that asks who", { lines: [{ ...wash(3), staff: null }] }, "Pick who handled Wash."],
    ["someone who isn't active staff", { lines: [{ ...wash(3), staff: "Zed" }] }, "Pick a staff member from the list."],
    ["two decimals of a kilo", { lines: [wash(6.55)] }, "Kilos can have one decimal, like 6.5."],
    ["half a sachet", { lines: [soap(1.5)] }, "Quantity must be a whole number."],
    [
      "an item that isn't on the menu",
      { lines: [{ itemId: "gone", optionId: "x", qty: 1, staff: null }] },
      "This item is no longer on the menu. Remove it from the order.",
    ],
    [
      "a discount above the subtotal",
      { discount: { kind: "amount", value: 226 } },
      "The discount can't be more than the subtotal.",
    ],
    ["a discount above 100%", { discount: { kind: "percent", value: 101 } }, "A discount can't be more than 100%."],
    ["notes that are too long", { notes: "x".repeat(151) }, "Keep the notes under 150 characters."],
  ])("%s", (_name, changes, message) => {
    expect(refusal(changes)).toBe(message);
  });

  test("Drop-Off and Self-Service in one order", () => {
    const both = ["drop-off", "self-service"].map((itemId) => ({ itemId, optionId: "regular", qty: 1, staff: null }));
    expect(refusal({ lines: both })).toBe(
      "Pick only one of Drop-Off or Self-Service. Remove the other from the order.",
    );
  });

  test("an item hidden since the page was opened", () => {
    const hidden = menu.map((item) => (item.id === "soap" ? { ...item, hidden: true } : item));
    expect(buildSale(order({ lines: [soap(1)] }), hidden, ["Ana"])).toEqual({
      ok: false,
      error: "Soap is no longer on the menu. Remove it from the order.",
    });
  });
});
