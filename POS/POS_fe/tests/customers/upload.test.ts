// Customers → Upload: reading a file, the preview, saving.
import { ok } from "@/tests/helpers/story";
import {
  cleanCell,
  phoneKey,
  previewCustomerImport,
  splitNameLocation,
  toSend,
  customerCanTick,
} from "@/lib/customer-import";

const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
ok("split T1 2C", eq(splitNameLocation("Sample Name T1 2C"), { name: "Sample Name", location: "T1 2C" }));
ok(
  "split T1-2C, t2 15a, Tower 3 7B, T3 alone",
  eq(splitNameLocation("Ana T1-2C"), { name: "Ana", location: "T1 2C" }) &&
    eq(splitNameLocation("Ben t2 15a"), { name: "Ben", location: "T2 15A" }) &&
    eq(splitNameLocation("Cy Tower 3 7B"), { name: "Cy", location: "T3 7B" }) &&
    eq(splitNameLocation("Dee T3"), { name: "Dee", location: "T3" }),
);
ok(
  "no ending / T4 / name too short: whole",
  eq(splitNameLocation("Eve Santos"), { name: "Eve Santos", location: "" }) &&
    splitNameLocation("Fay T4 2C").location === "" &&
    splitNameLocation("T1 2C").location === "",
);
ok(
  "phone formats match",
  phoneKey("+63 917 123 4567") === phoneKey("0917-123-4567") &&
    phoneKey("639171234567") === "09171234567" &&
    phoneKey("9171234567") === "09171234567",
);
ok(
  "Excel-style cells unwrapped",
  cleanCell('="09171234567"') === "09171234567" &&
    cleanCell("=09171234567") === "09171234567" &&
    cleanCell("'0917 123 4567") === "0917 123 4567" &&
    cleanCell("=SUM(A1)") === "=SUM(A1)" &&
    cleanCell(" Ana ") === "Ana",
);
{
  const q = previewCustomerImport(
    'Customer,Phone Number\r\nPat Lim T2 16V,"=""09170001111"""\r\nRay Go,=09170002222',
    [],
  );
  ok(
    "utak phone cells, quoted or not, read as phones",
    q.ok &&
      q.rows.every((r) => r.status === "new") &&
      q.ok &&
      q.rows[0].phone === "09170001111" &&
      q.rows[0].location === "T2 16V" &&
      q.rows[1].phone === "09170002222",
  );
}
const st = { id: "s", name: "Ed" };
const existing = [
  { id: "c1", name: "Gia", phone: "0917 111 2222", location: "", archived: null },
  { id: "c2", name: "Hal", phone: "", location: "T1 5A", archived: null },
  { id: "c3", name: "Ivy", phone: "+63 918 333 4444", location: "", archived: { at: "x", by: st } },
];
const csv = [
  "Customer,Phone Number,Email Address,Note,Transactions,Total Amount Purchase",
  'Jo Reyes T2 8B,0919 555 6666,JO@x.com,likes fold,3,"₱1,250.50"',
  "Gia,+639171112222,gia@x.com,,10,5000",
  "Hal T1 5A,,,,,",
  "Kim,0919 555 6666,,,,",
  "X,,,,,",
  "Lou,abc,,,,",
  "Mo,0919 777 0001,bad-email,,,",
  "Ned,0919 777 0002,,,2.5,",
  "Ivy,09183334444,,,,",
].join("\r\n");
const p = previewCustomerImport(csv, existing as never);
const st_ = p.ok ? p.rows.map((r) => r.status).join() : "";
ok("statuses", st_ === "new,update,problem,problem,problem,problem,problem,problem,update");
if (p.ok) {
  const [jo, gia, hal, kim, x, lou, mo, ned, ivy] = p.rows;
  ok(
    "new row: split, email lowercased, prior read",
    jo.name === "Jo Reyes" &&
      jo.location === "T2 8B" &&
      jo.email === "jo@x.com" &&
      eq(jo.prior, { orders: 3, spent: 1250.5 }),
  );
  ok("update by +63 phone", gia.matchId === "c1");
  ok(
    "no phone: can't be added, unticked (decision 0050)",
    hal.problem === "Enter the customer's phone number." &&
      !customerCanTick(hal) &&
      customerCanTick(jo) &&
      customerCanTick(gia),
  );
  ok("same phone twice in the file", kim.problem?.startsWith("Same phone as line 2") === true);
  ok(
    "problems say why",
    x.problem === "Enter the customer's name." &&
      lou.problem!.startsWith("Enter a valid phone") &&
      mo.problem!.startsWith("Enter a valid email") &&
      ned.problem!.startsWith("Enter the number of orders"),
  );
  ok("archived match labelled", ivy.matchName === "Ivy, archived");
}
ok(
  "missing Customer column",
  !previewCustomerImport("Name2,Phone\nA,1", []).ok &&
    !previewCustomerImport("", []).ok &&
    !previewCustomerImport("Customer\n", []).ok,
);

// Store
const store = await import("@/lib/data/customers");
const { writeJson, dataFile } = await import("@/lib/data/store");
await writeJson(dataFile("customers.json"), [
  {
    id: "c1",
    name: "Gia",
    phone: "0917 111 2222",
    location: "T3 1A",
    email: "",
    notes: "typed",
    createdAt: "x",
    createdBy: st,
    updatedAt: "x",
  },
  {
    id: "c3",
    name: "Ivy",
    phone: "+63 918 333 4444",
    location: "",
    email: "ivy@old.com",
    notes: "",
    createdAt: "x",
    createdBy: st,
    updatedAt: "x",
    archived: { at: "x", by: st },
  },
]);
const now = new Date("2026-12-13T05:00:00Z");
const send = p.ok ? p.rows.filter((r) => ["new", "update"].includes(r.status)).map(toSend) : [];
const bad = await store.importCustomers(
  "c.csv",
  [...send, { name: "", phone: "", location: "", email: "", notes: "", orders: null, spent: null }],
  st,
  now,
);
ok("all or nothing", !bad.ok && (await store.readCustomers()).length === 2);
const r = await store.importCustomers("utak/c.csv", send, st, now);
const list = await store.readCustomers();
const gia = list.find((c) => c.id === "c1")!;
const ivy = list.find((c) => c.id === "c3")!;
const jo = list.find((c) => c.name === "Jo Reyes")!;
ok("1 added, 2 updated", r.ok && r.added === 1 && r.updated === 2 && list.length === 3);
ok(
  "update fills empty email only; name, phone, location, typed notes kept; prior set",
  gia.email === "gia@x.com" &&
    gia.notes === "typed" &&
    gia.location === "T3 1A" &&
    gia.phone === "0917 111 2222" &&
    gia.prior?.orders === 10 &&
    gia.prior?.spent === 5000,
);
ok(
  "archived stays archived; email kept; no prior when not given",
  Boolean(ivy.archived) && ivy.email === "ivy@old.com" && ivy.prior === undefined,
);
ok(
  "new customer with location, prior, upload stamp",
  jo.location === "T2 8B" &&
    jo.prior?.spent === 1250.5 &&
    jo.imported?.fileName === "c.csv" &&
    jo.imported.by.name === "Ed",
);
const twice = await store.importCustomers(
  "c.csv",
  [
    toSend({ ...(p.ok ? p.rows[0] : ({} as never)), name: "A1" }),
    toSend({ ...(p.ok ? p.rows[0] : ({} as never)), name: "A2" }),
  ],
  st,
  now,
);
ok("same phone twice refused on the server", !twice.ok);
