// Profit & Loss: other expenses grouped by section.
import { ok } from "@/tests/helpers/story";
import { groupBySection, profitAndLoss } from "@/lib/pl";

const S = [
  { id: "rent", name: "Rent & utilities" },
  { id: "tax", name: "Taxes" },
  { id: "empty", name: "Empty" },
  { id: "other", name: "Other" },
];
const other = [
  { name: "Water bill", amount: 400, section: "rent" },
  { name: "water  bill", amount: 450, section: "rent" },
  { name: "Rent", amount: 15000, section: "rent" },
  { name: "Permit", amount: 5000, section: "tax", whole: true },
  { name: "Snacks", amount: 100 },
  { name: "Lost", amount: 50, section: "gone" },
];
const g = groupBySection(other, S);
ok("section list order, empty left out", g.map((x) => x.id).join() === "rent,tax,other");
ok(
  "lines by name inside a section, biggest first",
  g[0].lines.map((l) => `${l.label}:${l.amount}:${l.note}`).join("|") === "Rent:15000:1 entry|Water bill:850:2 entries",
);
ok("subtotal", g[0].total === 15850 && g[1].total === 5000);
ok("whole business label kept", g[1].lines[0].label === "Permit (Whole business)");
ok("no / unknown section counts as Other", g[2].total === 150 && g[2].lines.length === 2);
const pl = profitAndLoss({
  sales: [],
  costOfGoods: 0,
  expenses: [{ name: "Soap", amount: 200 }],
  other,
  sections: S,
  salaries: [],
  openCutoffs: 0,
});
ok(
  "subtotals add up to the Other total; totals unchanged",
  pl.otherBySection.reduce((t, x) => t + x.total, 0) === pl.otherTotal &&
    pl.otherTotal === 21000 &&
    pl.expensesTotal === 21200 &&
    pl.netProfit === -21200,
);
ok(
  "no sections given: one Other section",
  profitAndLoss({ sales: [], costOfGoods: 0, expenses: [], other, salaries: [], openCutoffs: 0 })
    .otherBySection.map((x) => x.name)
    .join() === "Other",
);
ok(
  "nothing: no sections",
  profitAndLoss({ sales: [], costOfGoods: 0, expenses: [], salaries: [], openCutoffs: 0 }).otherBySection.length === 0,
);

// Through the data layer: renaming a section changes the heading; one branch leaves Whole business out
const store = await import("@/lib/data/other-expenses");
const { getProfitAndLoss } = await import("@/lib/data/pl");
const who = { id: "s1", name: "Ed" };
const now = new Date("2026-12-13T05:00:00Z");
const r = await store.saveExpenseSheet(
  [
    {
      key: "n1",
      id: null,
      fields: { section: "rent-utilities", date: "2026-12-01", branch: "whole", name: "Rent", amount: "1000", tag: "" },
    },
    {
      key: "n2",
      id: null,
      fields: { section: "taxes-permits", date: "2026-12-02", branch: "whole", name: "Permit", amount: "300", tag: "" },
    },
  ],
  who,
  now,
);
await store.renameSection("rent-utilities", "Rent & bills");
const all = await getProfitAndLoss("2026-12-01", "2026-12-13", "all");
ok(
  "data: sections from the saved list, renamed heading",
  r.ok &&
    all.otherBySection.map((x) => `${x.name}:${x.total}`).join() ===
      "Rent & bills:1000,Taxes, permits & registration:300",
);
