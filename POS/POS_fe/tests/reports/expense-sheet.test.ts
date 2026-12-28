// Reports → Expenses: sections, and saving the sheet.
import { ok } from "@/tests/helpers/story";
import {
  checkSheetRow,
  DEFAULT_SECTIONS,
  newSectionId,
  OTHER_SECTION_ID,
  removeSectionProblem,
  sectionNameProblem,
  sectionOf,
} from "@/lib/other-expenses";

const T = "2026-12-13";
const S = DEFAULT_SECTIONS;
ok(
  "default list: 9 sections, Direct labor first, Other last",
  S.length === 9 && S[0].name === "Direct labor" && S[8].id === OTHER_SECTION_ID,
);
ok("no section = Other", sectionOf({}) === "other" && sectionOf({ sectionId: "rent-utilities" }) === "rent-utilities");
ok(
  "section names: blank, too long, taken (any case), renaming itself ok",
  sectionNameProblem(" ", S) !== null &&
    sectionNameProblem("x".repeat(41), S) !== null &&
    sectionNameProblem("direct LABOR", S)!.includes("already") &&
    sectionNameProblem("Direct labor", S, "direct-labor") === null &&
    sectionNameProblem("Marketing", S) === null,
);
ok("new ids unique", newSectionId("Marketing & ads", S) === "marketing-ads" && newSectionId("Other", S) === "other-2");
ok(
  "remove: Other never; in use says how many",
  removeSectionProblem("other", 0)!.includes("can't be removed") &&
    removeSectionProblem("transport", 3)!.startsWith("3 expenses are") &&
    removeSectionProblem("transport", 0) === null,
);
const ids = S.map((x) => x.id);
const row = (f: Record<string, string>) =>
  checkSheetRow(
    { section: "rent-utilities", date: "2026-12-01", branch: "1", name: "Rent", amount: "15000", tag: "", ...f },
    T,
    [1],
    ids,
  );
ok(
  "sheet row ok, blank tag = none",
  (() => {
    const r = row({});
    return r.ok && r.value.sectionId === "rent-utilities" && r.value.tag === null;
  })(),
);
ok(
  "sheet row: bad section / tag",
  (() => {
    const a = row({ section: "nope" });
    const b = row({ tag: "GCash" });
    return !a.ok && a.error === "Pick a section." && !b.ok && b.error.startsWith("Pick Cash");
  })(),
);
ok(
  "sheet row: same field rules as + Add expense",
  (() => {
    const r = row({ amount: "0" });
    return !r.ok && r.error === "The amount must be more than ₱0.";
  })(),
);

const store = await import("@/lib/data/other-expenses");
const who = { id: "s1", name: "Ed" };
const now = new Date("2026-12-13T05:00:00Z");
ok("sections start as the default list", (await store.readSections()).length === 9);
const add = await store.addSection("Marketing");
ok("add section", add.ok && add.section.id === "marketing" && (await store.readSections()).length === 10);
ok(
  "rename section; duplicate refused",
  (await store.renameSection("marketing", "Ads & marketing")).ok &&
    !(await store.renameSection("marketing", "Other")).ok,
);
const save1 = await store.saveExpenseSheet(
  [
    {
      key: "new-1",
      id: null,
      fields: { section: "marketing", date: "2026-12-02", branch: "whole", name: "Flyers", amount: "500", tag: "Cash" },
    },
    {
      key: "new-2",
      id: null,
      fields: {
        section: "rent-utilities",
        date: "2026-12-01",
        branch: "whole",
        name: "Rent",
        amount: "15000",
        tag: "",
      },
    },
  ],
  who,
  now,
);
const list1 = await store.readOtherExpenses();
ok(
  "sheet save: new rows added with section and tag",
  save1.ok &&
    save1.added === 2 &&
    list1.length === 2 &&
    list1[0].sectionId === "marketing" &&
    list1[0].tag === "Cash" &&
    list1[1].tag === undefined,
);
const flyers = list1[0];
const bad = await store.saveExpenseSheet(
  [
    {
      key: flyers.id,
      id: flyers.id,
      fields: { section: "marketing", date: "2026-12-02", branch: "whole", name: "Flyers", amount: "650", tag: "" },
    },
    {
      key: "new-3",
      id: null,
      fields: { section: "marketing", date: "2026-12-31", branch: "whole", name: "Future", amount: "1", tag: "" },
    },
  ],
  who,
  now,
);
ok(
  "sheet save: all or nothing, problem rows named",
  !bad.ok &&
    bad.rowErrors?.["new-3"] === "The date can't be after today." &&
    !bad.rowErrors?.[flyers.id] &&
    (await store.readOtherExpenses())[0].amount === 500,
);
const save2 = await store.saveExpenseSheet(
  [
    {
      key: flyers.id,
      id: flyers.id,
      fields: { section: "marketing", date: "2026-12-02", branch: "whole", name: "Flyers", amount: "650", tag: "" },
    },
  ],
  { id: "s2", name: "Ana" },
  now,
);
const f2 = (await store.readOtherExpenses()).find((e) => e.id === flyers.id)!;
ok(
  "sheet save: edit keeps who added, sets edited, clears the tag",
  save2.ok &&
    save2.changed === 1 &&
    f2.amount === 650 &&
    f2.added.by.name === "Ed" &&
    f2.edited?.by.name === "Ana" &&
    f2.tag === undefined,
);
ok(
  "remove section in use refused, says 1",
  await (async () => {
    const r = await store.removeSection("marketing");
    return !r.ok && r.error.startsWith("1 expense is");
  })(),
);
await store.removeOtherExpense(flyers.id, "Typed twice", who, now);
ok(
  "removed expenses don't block removing a section",
  (await store.removeSection("marketing")).ok && (await store.readSections()).length === 9,
);
ok("Other can't be removed", !(await store.removeSection("other")).ok);
const imp = await store.importOtherExpenses(
  "nov.csv",
  "whole",
  [{ date: "2026-11-01", name: "Water bill", amount: 850 }],
  who,
  now,
  "rent-utilities",
);
ok(
  "upload with a section",
  imp.ok && (await store.readOtherExpenses()).some((e) => e.name === "Water bill" && e.sectionId === "rent-utilities"),
);
ok(
  "upload with an unknown section refused",
  !(
    await store.importOtherExpenses(
      "nov.csv",
      "whole",
      [{ date: "2026-11-01", name: "X", amount: 1 }],
      who,
      now,
      "gone",
    )
  ).ok,
);
ok(
  "hand add / sheet save keep sections and uploads",
  (await store.readOtherImports()).length === 1 &&
    (await store.addOtherExpense({ date: T, branch: "whole", name: "Y", amount: "1" }, who, now)).ok &&
    (await store.readSections()).length === 9 &&
    (await store.readOtherImports()).length === 1,
);
