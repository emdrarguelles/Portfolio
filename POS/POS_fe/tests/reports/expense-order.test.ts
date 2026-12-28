// Reports → Expenses: your own order of rows.
import { ok } from "@/tests/helpers/story";
import {
  changedOrder,
  compareInSection,
  currentGroups,
  insertBelow,
  mergeSectionOrder,
  moveRow,
  nextPosition,
  orderExpenses,
  stepRow,
} from "@/lib/expense-order";
import { DEFAULT_SECTIONS } from "@/lib/other-expenses";

const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const st = { at: "2026-12-01T00:00:00Z", by: { id: "s", name: "Ed" } };
const E = (id: string, date: string, sectionId?: string, position?: number) => ({
  id,
  date,
  sectionId,
  position,
  added: st,
});
// Rules
ok(
  "never moved first (oldest date), then by position",
  eq(
    [
      E("c", "2026-12-05", undefined, 1),
      E("a", "2026-12-03"),
      E("b", "2026-12-01"),
      E("d", "2026-12-01", undefined, 0.5),
    ]
      .sort(compareInSection)
      .map((e) => e.id),
    ["b", "a", "d", "c"],
  ),
);
ok(
  "grouped by the section list, Other last",
  eq(
    orderExpenses(
      [E("o", "2026-12-01"), E("r", "2026-12-09", "rent-utilities"), E("l", "2026-12-09", "direct-labor")],
      DEFAULT_SECTIONS,
    ).map((e) => e.id),
    ["l", "r", "o"],
  ),
);
ok(
  "next position after every row",
  nextPosition([{ position: 3 }, {}, { position: 7 }]) === 8 && nextPosition([]) === 1,
);
ok(
  "merge: hidden rows keep their places",
  eq(mergeSectionOrder(["a", "H1", "b", "c", "H2"], ["c", "a", "b"]), ["c", "H1", "a", "b", "H2"]),
);
ok(
  "merge: a row new to the section lands among the shown ones",
  eq(mergeSectionOrder(["a", "H", "b"], ["a", "x", "b"]), ["a", "H", "x", "b"]),
);
ok(
  "merge: new row last goes after the last shown row, before hidden ones",
  eq(mergeSectionOrder(["a", "b", "H"], ["a", "b", "x"]), ["a", "b", "x", "H"]),
);
const G = [
  { section: "s1", keys: ["a", "b", "c"] },
  { section: "s2", keys: ["d", "e"] },
];
ok(
  "drag down within a section: goes after the target",
  eq(moveRow(G, "a", { row: "c" })!.groups[0].keys, ["b", "c", "a"]),
);
ok("drag up: goes before the target", eq(moveRow(G, "c", { row: "a" })!.groups[0].keys, ["c", "a", "b"]));
const across = moveRow(G, "b", { row: "e" })!;
ok(
  "drag to another section: before the target, section changes",
  across.section === "s2" &&
    eq(across.groups, [
      { section: "s1", keys: ["a", "c"] },
      { section: "s2", keys: ["d", "b", "e"] },
    ]),
);
ok("drop on a heading: first in that section", eq(moveRow(G, "c", { heading: "s2" })!.groups[1].keys, ["c", "d", "e"]));
ok("drop on itself: nothing", moveRow(G, "a", { row: "a" }) === null);
ok("↓ within a section", eq(stepRow(G, "a", 1)!.groups[0].keys, ["b", "a", "c"]));
const down = stepRow(G, "c", 1)!;
ok("↓ at the bottom: first in the next section", down.section === "s2" && eq(down.groups[1].keys, ["c", "d", "e"]));
const up = stepRow(G, "d", -1)!;
ok("↑ at the top: last in the section above", up.section === "s1" && eq(up.groups[0].keys, ["a", "b", "c", "d"]));
ok("↑ at the very top / ↓ at the very bottom: nothing", stepRow(G, "a", -1) === null && stepRow(G, "e", 1) === null);
ok("insert below", eq(insertBelow(G, "b", "new-1")[0].keys, ["a", "b", "new-1", "c"]));
const rows = [
  { key: "a", section: "s1" },
  { key: "b", section: "s2" },
  { key: "c", section: "s1" },
  { key: "new-1", section: "other" },
];
ok(
  "groups with no moves: page order, section list order, empty left out",
  eq(currentGroups(null, rows, ["s1", "s2", "s3", "other"]), [
    { section: "s1", keys: ["a", "c"] },
    { section: "s2", keys: ["b"] },
    { section: "other", keys: ["new-1"] },
  ]),
);
const lay = [
  { section: "s1", keys: ["c", "a"] },
  { section: "s2", keys: ["b"] },
];
ok(
  "after moves: a row changed in the dropdown goes to the end of its new section; Add Row rows at the end of theirs",
  eq(
    currentGroups(
      lay,
      [
        { key: "a", section: "s2" },
        { key: "b", section: "s2" },
        { key: "c", section: "s1" },
        { key: "new-2", section: "s1" },
      ],
      ["s1", "s2"],
    ),
    [
      { section: "s1", keys: ["c", "new-2"] },
      { section: "s2", keys: ["b", "a"] },
    ],
  ),
);
ok(
  "changed order: only sections that differ; Add Row rows don't count",
  eq(
    changedOrder(
      [
        { section: "s1", keys: ["c", "a", "new-9"] },
        { section: "s2", keys: ["b"] },
      ],
      [
        { section: "s1", keys: ["a", "c"] },
        { section: "s2", keys: ["b"] },
      ],
      (k) => !k.startsWith("new-"),
    ),
    [{ section: "s1", keys: ["c", "a"] }],
  ),
);

// Store
const store = await import("@/lib/data/other-expenses");
const who = { id: "s1", name: "Ed" };
const now = new Date("2026-12-13T05:00:00Z");
const row = (name: string, date: string, section = "rent-utilities", branch = "whole") => ({
  section,
  date,
  branch,
  name,
  amount: "100",
  tag: "",
});
const s1 = await store.saveExpenseSheet(
  [
    { key: "new-1", id: null, fields: row("Rent", "2026-12-01") },
    { key: "new-2", id: null, fields: row("Water", "2026-12-02") },
    { key: "new-3", id: null, fields: row("Power", "2026-11-20") },
    { key: "new-4", id: null, fields: row("Wages", "2026-12-03", "direct-labor") },
  ],
  who,
  now,
);
const ordered = async () =>
  orderExpenses(
    (await store.readOtherExpenses()).filter((e) => !e.removed),
    await store.readSections(),
  );
const names = async (sec?: string) => (await ordered()).filter((e) => !sec || e.sectionId === sec).map((e) => e.name);
ok(
  "new rows from the sheet land at the end, in the order sent",
  s1.ok &&
    eq(await names("rent-utilities"), ["Rent", "Water", "Power"]) &&
    eq(await names(), ["Wages", "Rent", "Water", "Power"]),
);
const id = async (n: string) => (await store.readOtherExpenses()).find((e) => e.name === n)!.id;
// Move Power to top of Rent & utilities, while only December is shown (Power hidden? no: show only Rent, Water)
const shownDec = [await id("Water"), await id("Rent")];
const s2 = await store.saveExpenseSheet([], who, now, [{ section: "rent-utilities", keys: shownDec }]);
ok(
  "move while filtered: shown rows swap, the hidden one keeps its place",
  s2.ok && s2.reordered === 1 && eq(await names("rent-utilities"), ["Water", "Rent", "Power"]),
);
// Move Wages into Rent & utilities, between Water and Rent, with an edit, plus a + row under Rent
const wages = await id("Wages");
const s3 = await store.saveExpenseSheet(
  [
    { key: wages, id: wages, fields: row("Wages", "2026-12-03", "rent-utilities") },
    { key: "new-5", id: null, fields: row("Gas", "2026-12-04") },
  ],
  who,
  now,
  [{ section: "rent-utilities", keys: [await id("Water"), wages, await id("Rent"), "new-5", await id("Power")] }],
);
ok(
  "move to another section + insert below, saved together",
  s3.ok &&
    s3.changed === 1 &&
    s3.added === 1 &&
    eq(await names("rent-utilities"), ["Water", "Wages", "Rent", "Gas", "Power"]),
);
const bad = await store.saveExpenseSheet([{ key: "new-6", id: null, fields: row("Future", "2026-12-31") }], who, now, [
  { section: "rent-utilities", keys: [await id("Power"), await id("Water")] },
]);
ok(
  "all or nothing: a bad row, the order isn't saved either",
  !bad.ok && eq(await names("rent-utilities"), ["Water", "Wages", "Rent", "Gas", "Power"]),
);
ok(
  "unknown section in the order refused",
  !(await store.saveExpenseSheet([], who, now, [{ section: "gone", keys: [] }])).ok,
);
ok("nothing to save refused", !(await store.saveExpenseSheet([], who, now, [])).ok);
const ch = await store.saveExpenseSheet(
  [{ key: await id("Rent"), id: await id("Rent"), fields: row("Rent", "2026-12-01", "other") }],
  who,
  now,
);
ok("section changed in the dropdown (no move): end of the new section", ch.ok && eq(await names("other"), ["Rent"]));
await store.addOtherExpense({ date: "2026-12-05", branch: "whole", name: "Typed", amount: "5" }, who, now);
ok(
  "+ Add expense (panel): end of Other",
  eq(
    (await ordered()).filter((e) => (e.sectionId ?? "other") === "other").map((e) => e.name),
    ["Rent", "Typed"],
  ),
);
const imp = await store.importOtherExpenses(
  "dec.csv",
  "whole",
  [
    { date: "2026-12-09", name: "Late", amount: 1 },
    { date: "2026-12-02", name: "Early", amount: 1 },
  ],
  who,
  now,
  "rent-utilities",
);
ok(
  "upload: end of its section, in date order",
  imp.ok && eq((await names("rent-utilities")).slice(-2), ["Early", "Late"]),
);
ok(
  "upload keeps the sections list",
  (await store.addSection("Marketing")).ok &&
    (await store.importOtherExpenses("x.csv", "whole", [{ date: "2026-12-01", name: "Z", amount: 1 }], who, now)).ok &&
    (await store.readSections()).some((x) => x.id === "marketing"),
);
