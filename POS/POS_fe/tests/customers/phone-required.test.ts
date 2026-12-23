// @ts-nocheck: written as plain JavaScript before the test suite existed (moved 2026-12-23)
// Every order needs a customer or walk-in with a phone number (decision 0050).
import { step } from "@/tests/helpers/story";
import assert from "node:assert/strict";
const cart = await import("@/lib/cart"),
  cu = await import("@/lib/customers"),
  imp = await import("@/lib/customer-import");
const tx = await import("@/lib/transactions"),
  store = await import("@/lib/data/customers");
const sales = await import("@/lib/data/sales"),
  parked = await import("@/lib/data/parked"),
  st = await import("@/lib/data/store");
assert.equal(st.DATA_DIR, process.env.DATA_DIR);

const by = { id: "s1", name: "Tester" };
const C = (o) => ({
  id: "x",
  name: "Old One",
  phone: "",
  location: "T1 1A",
  email: "",
  notes: "",
  createdAt: "2026-01-01",
  createdBy: by,
  updatedAt: "2026-01-01",
  ...o,
});
await step("walk-in: name and phone are tidied and kept", () =>
  assert.deepEqual(cart.buildWalkIn({ name: "  Ana  Cruz ", phone: " 0917 123 4567 " }), {
    ok: true,
    contact: { name: "Ana Cruz", phone: "0917 123 4567" },
  }),
);
await step("walk-in: no name refused on name", () => {
  const r = cart.buildWalkIn({ name: " ", phone: "09171234567" });
  assert.equal(r.field, "name");
});
await step("walk-in: no phone refused on phone", () => {
  const r = cart.buildWalkIn({ name: "Ana", phone: "  " });
  assert.equal(r.field, "phone");
  assert.equal(r.error, "Enter the customer's phone number.");
});
await step("walk-in: bad phones refused", () => {
  for (const p of ["123", "abc", "0917x1234567", "1".repeat(16), "0917-123-4567-00-000-0"])
    assert.equal(cart.buildWalkIn({ name: "Ana", phone: p }).ok, false, p);
});
await step("walk-in: old browser value true, text and null refused", () => {
  for (const v of [true, "walk-in", null, {}]) assert.equal(cart.buildWalkIn(v).ok, false);
});
await step("park: phone required", () => assert.equal(cart.buildCustomer({ name: "Ana", phone: "" }).field, "phone"));
await step("business details: phone still optional", () => assert.equal(cart.phoneProblem(""), null));
await step("order problem: none, walk-in, saved customer", () => {
  assert.match(cart.orderCustomerProblem(null), /Pick a customer/);
  assert.equal(cart.orderCustomerProblem({ walkIn: true, name: "Ana", phone: "09171234567" }), null);
  assert.match(cart.orderCustomerProblem({ walkIn: true, name: "Ana", phone: "" }), /walk-in's name and phone/);
  assert.match(cart.orderCustomerProblem({ id: "a", name: "Ben", phone: "" }), /customer's phone/);
  assert.equal(cart.orderCustomerProblem({ id: "a", name: "Ben", phone: "09171234567" }), null);
});
const P = { claimNo: 3, customer: { name: "Ana", phone: "", notes: "" }, lines: [], discountRule: null };
await step("old parked walk-in without phone opens and is blocked until added", () => {
  const s = cart.cartFromParked({ ...P, walkIn: true });
  assert.deepEqual(s.customer, { walkIn: true, name: "Ana", phone: "" });
  assert.ok(cart.orderCustomerProblem(s.customer));
});
await step("parked walk-in with phone opens ready to pay", () =>
  assert.equal(
    cart.orderCustomerProblem(
      cart.cartFromParked({ ...P, customer: { name: "Ana", phone: "09171234567" }, walkIn: true }).customer,
    ),
    null,
  ),
);
await step("parked with a saved customer keeps that customer", () =>
  assert.equal(
    cart.customerRefOf(cart.cartFromParked({ ...P, linkedCustomer: { id: "a", name: "Ben", phone: "1" } }).customer).id,
    "a",
  ),
);
await step("names shown", () => {
  assert.equal(cart.orderCustomerName({ walkIn: true, name: "Ana", phone: "1" }), "Ana (Walk-in)");
  assert.equal(cart.orderCustomerName({ id: "a", name: "Ben", phone: "1" }), "Ben");
});
await step("customer: phone required", () => assert.equal(cu.checkCustomer({ name: "Ben", phone: "" }).field, "phone"));
await step("Customers page: editing a row without a phone is refused, others' gaps don't block", () => {
  const ex = [C({ id: "a" }), C({ id: "b", phone: "09170000001" })];
  assert.ok(cu.checkCustomerChanges(ex, [{ key: "a", id: "a", fields: { ...ex[0], name: "New" } }]).errors.a);
  assert.equal(cu.checkCustomerChanges(ex, [{ key: "b", id: "b", fields: { ...ex[1], name: "New" } }]).ok, true);
});
await st.writeJson(st.dataFile("customers.json"), [
  C({ id: "a", name: "No Phone" }),
  C({ id: "b", name: "Has Phone", phone: "0917 000 0001" }),
  C({ id: "c", name: "Also None" }),
]);
await step("store: add customer without phone refused, nothing saved", async () => {
  assert.equal((await store.addCustomer({ name: "Zed", phone: "" }, by)).field, "phone");
  assert.equal((await store.readCustomers()).length, 3);
});
await step("store: duplicate phone refused on phone", async () => {
  const r = await store.addCustomer({ name: "Zed", phone: "09170000001" }, by);
  assert.equal(r.field, "phone");
  assert.match(r.error, /Has Phone/);
});
await step("store: new customer with phone saved", async () =>
  assert.equal((await store.addCustomer({ name: "Zed", phone: "09170000009" }, by)).ok, true),
);
await step("missing phone: bad and taken numbers refused", async () => {
  assert.equal((await store.addMissingPhone("a", "12", by)).field, "phone");
  assert.match((await store.addMissingPhone("a", "0917-000-0001", by)).error, /Has Phone/);
});
await step("missing phone: filled in, rest untouched", async () => {
  const r = await store.addMissingPhone("a", "0917 000 0002", by);
  assert.equal(r.customer.phone, "0917 000 0002");
  assert.equal(r.customer.location, "T1 1A");
  assert.equal(r.customer.updatedBy.name, "Tester");
});
await step("missing phone: never overwrites one", async () => {
  assert.equal((await store.addMissingPhone("a", "09170000003", by)).ok, false);
  assert.equal((await store.getCustomer("a")).phone, "0917 000 0002");
});
await step("missing phone: unknown id refused", async () =>
  assert.equal((await store.addMissingPhone("nope", "09170000003", by)).ok, false),
);
await step("two people filling the same gap: only the first wins", async () => {
  const r = await Promise.all([
    store.addMissingPhone("c", "09170000005", by),
    store.addMissingPhone("c", "09170000006", by),
  ]);
  assert.deepEqual(
    r.map((x) => x.ok),
    [true, false],
  );
});
const ex = await store.readCustomers();
await step("upload: no Phone Number column refused", () =>
  assert.match(imp.previewCustomerImport("Customer\nAna", ex).error, /Phone Number/),
);
await step("upload: no phone = can't be added; update and new still work", () => {
  const r = imp.previewCustomerImport(
    'Customer,Phone Number\nAna T1 2C,\nBen,="09175550000"\nX Y,+639170000001\nDup,0917 555 0000',
    ex,
  ).rows;
  assert.deepEqual(
    r.map((x) => x.status),
    ["problem", "new", "update", "problem"],
  );
  assert.equal(r[0].problem, "Enter the customer's phone number.");
});
await step("upload: server refuses a row without phone, saves nothing", async () => {
  const n = (await store.readCustomers()).length;
  assert.equal(
    (
      await store.importCustomers(
        "f.csv",
        [
          { name: "Q Q", phone: "09178880000" },
          { name: "No", phone: "" },
        ],
        by,
      )
    ).ok,
    false,
  );
  assert.equal((await store.readCustomers()).length, n);
});
const draft = {
  lines: [],
  subtotal: 10,
  discount: 0,
  total: 10,
  discountRule: null,
  method: "Cash",
  cashReceived: 10,
  change: 0,
  notes: "",
  createdAt: "2026-12-20T01:00:00Z",
  branchId: 1,
  branchName: "B",
};
await step("sale keeps the walk-in contact through link and unlink", async () => {
  const s = await sales.saveSale({ ...draft, walkIn: true, walkInContact: { name: "Ana", phone: "09171234567" } });
  await sales.linkWalkInSales([s.receiptNo], { id: "b", name: "Has Phone", phone: "1" }, by);
  assert.equal((await sales.getSale(s.receiptNo)).walkInContact.phone, "09171234567");
  await sales.unlinkWalkInSale(s.receiptNo, by);
  assert.equal((await sales.getSale(s.receiptNo)).walkInContact.name, "Ana");
});
await step("parked walk-in, then paid: contact on the sale", async () => {
  const o = (
    await parked.parkOrder(
      {
        lines: [],
        subtotal: 10,
        discount: 0,
        total: 10,
        discountRule: null,
        branchId: 1,
        branchName: "B",
        customer: { name: "Cy", phone: "09172223333", notes: "" },
        walkIn: true,
      },
      "2026-12-20T01:00:00Z",
    )
  ).order;
  const s = await sales.payParkedOrder(o.claimNo, {
    ...draft,
    walkIn: true,
    walkInContact: { name: "Cy", phone: "09172223333" },
  });
  assert.equal(s.sale.walkInContact.name, "Cy");
  assert.equal(s.sale.parked.phone, "09172223333");
});
await step("Transactions: found by walk-in name", async () => {
  const f = tx.parseTransactionParams({ notes: "ana" }, "2026-12-20");
  assert.deepEqual(
    tx.filterSales(await sales.readSales(), f).map((s) => s.walkInContact.name),
    ["Ana"],
  );
});
await step("Transactions: old walk-in sale without contact doesn't break search", () =>
  assert.equal(
    tx.filterSales(
      [{ ...draft, receiptNo: 1, walkIn: true }],
      tx.parseTransactionParams({ notes: "ana" }, "2026-12-20"),
    ).length,
    0,
  ),
);
