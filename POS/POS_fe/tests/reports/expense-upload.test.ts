// Expenses → Upload: reading a file, the preview, saving, removing an upload.
import { ok } from "@/tests/helpers/story";
import {
  duplicateKey,
  parseCsv,
  parseImportDate,
  parseTag,
  previewImport,
  tickedByDefault,
} from "@/lib/expense-import";
import { tidyFileName } from "@/lib/other-expenses";

const T = "2026-12-13";

ok(
  "csv: BOM, quotes, commas in quotes, doubled quotes, CRLF, blank lines",
  JSON.stringify(parseCsv('\uFEFF"Date","Name","Amount"\r\n"Nov 01, 2026","Rice, 5kg ""A""","1,250.50"\r\n\r\n')) ===
    JSON.stringify([
      ["Date", "Name", "Amount"],
      ["Nov 01, 2026", 'Rice, 5kg "A"', "1,250.50"],
    ]),
);
ok(
  "dates: utak, long month, ISO",
  parseImportDate("Nov 01, 2026") === "2026-11-01" &&
    parseImportDate("November 1, 2026") === "2026-11-01" &&
    parseImportDate("2026-11-01") === "2026-11-01",
);
ok(
  "dates: not real → blank",
  parseImportDate("Feb 30, 2026") === "" &&
    parseImportDate("11/01/2026") === "" &&
    parseImportDate("") === "" &&
    parseImportDate("Foo 01, 2026") === "",
);
ok(
  "tags",
  parseTag("Cash") === "Cash" &&
    parseTag("Non-Cash") === "Non-Cash" &&
    parseTag("noncash") === "Non-Cash" &&
    parseTag("GCash") === null,
);
ok(
  "file name: no folders",
  tidyFileName(String.raw`C:\Users\x\nov.csv`) === "nov.csv" &&
    tidyFileName("a/b/c.csv") === "c.csv" &&
    tidyFileName("") === "upload.csv",
);

const csv = [
  '"Date","Time","Name","Amount","Tag"',
  '"Nov 01, 2026","9:00 AM","Water bill","850","Cash"',
  '"Nov 02, 2026","9:00 AM","Deposit to bank","5,000","Cash"',
  '"Nov 03, 2026","9:00 AM","Rider","120.50","Non-Cash"',
  '"Dec 25, 2026","9:00 AM","Future","10","Cash"',
  '"Nov 04, 2026","9:00 AM","","10","Cash"',
  '"Nov 05, 2026","9:00 AM","Bad amount","abc","Cash"',
  '"Nov 06","9:00 AM","No year","10","Cash"',
].join("\r\n");
const existing = new Set([duplicateKey("2026-11-03", "rider", 120.5, 1)]);
const p = previewImport(csv, { today: T, branch: "1", branchIds: [1, 2], existing });
const st = p.ok ? p.rows.map((r) => r.status).join(",") : "";
ok(
  "preview statuses: add, deposit, duplicate, then 4 problems",
  st === "add,deposit,duplicate,problem,problem,problem,problem",
);
ok(
  "preview: lines, amounts, tags",
  p.ok &&
    p.rows[0].line === 2 &&
    p.rows[0].amount === 850 &&
    p.rows[0].tag === "Cash" &&
    p.rows[1].amount === 5000 &&
    p.rows[2].tag === "Non-Cash",
);
ok(
  "preview: problems say why",
  p.ok &&
    p.rows[3].problem === "The date can't be after today." &&
    p.rows[4].problem!.startsWith("Type what it was for") &&
    p.rows[5].problem!.startsWith("Type the amount") &&
    p.rows[6].problem!.includes("isn't a date"),
);
ok("only 'add' ticked by default", p.ok && p.rows.filter(tickedByDefault).length === 1);
const pw = previewImport(csv, { today: T, branch: "whole", branchIds: [1, 2], existing });
ok("another branch: the duplicate isn't one there", pw.ok && pw.rows[2].status === "add");
ok(
  "own sheet: Date, Name, Amount only, ISO dates",
  (() => {
    const q = previewImport("date,name,amount\n2026-12-01,Rent,15000\n", {
      today: T,
      branch: "2",
      branchIds: [1, 2],
      existing,
    });
    return q.ok && q.rows[0].status === "add" && q.rows[0].tag === null;
  })(),
);
ok(
  "missing columns / empty / header only",
  (() => {
    const a = previewImport("Date,Amount\nNov 01, 2026,5", { today: T, branch: "1", branchIds: [1], existing });
    const b = previewImport("", { today: T, branch: "1", branchIds: [1], existing });
    const c = previewImport("Date,Name,Amount\n", { today: T, branch: "1", branchIds: [1], existing });
    return (
      !a.ok && a.error.includes("at least Date, Name and Amount") && !b.ok && !c.ok && c.error.includes("no expenses")
    );
  })(),
);
ok(
  "too many rows",
  (() => {
    const big = "Date,Name,Amount\n" + "2026-12-01,X,1\n".repeat(2001);
    const q = previewImport(big, { today: T, branch: "1", branchIds: [1], existing });
    return !q.ok && q.error.includes("at most 2000");
  })(),
);

const {
  importOtherExpenses,
  removeOtherImport,
  readOtherExpenses,
  readOtherImports,
  addOtherExpense,
  removeOtherExpense,
} = await import("@/lib/data/other-expenses");
const { readBranches } = await import("@/lib/data/branches");
const b1 = String((await readBranches())[0].id);
const who = { id: "s1", name: "Ed" };
const now = new Date("2026-12-13T05:00:00Z");
const bad = await importOtherExpenses(
  "nov.csv",
  b1,
  [
    { date: "2026-11-01", name: "A", amount: 1 },
    { date: "2026-12-31", name: "B", amount: 2 },
  ],
  who,
  now,
);
ok(
  "save: one bad row → nothing saved",
  !bad.ok && bad.error.startsWith("Row 2:") && (await readOtherExpenses()).length === 0,
);
ok("save: nothing ticked refused", !(await importOtherExpenses("nov.csv", b1, [], who, now)).ok);
const good = await importOtherExpenses(
  String.raw`C:\x\nov.csv`,
  b1,
  [
    { date: "2026-11-01", name: "Water bill", amount: 850, tag: "Cash" },
    { date: "2026-11-03", name: "Rider", amount: 120.5, tag: "Non-Cash" },
  ],
  who,
  now,
);
const saved = await readOtherExpenses();
ok(
  "save: rows as other expenses with tag and upload id",
  good.ok &&
    good.upload.count === 2 &&
    good.upload.fileName === "nov.csv" &&
    saved.length === 2 &&
    saved.every((e) => e.importId === (good.ok ? good.upload.id : "")) &&
    saved[1].tag === "Non-Cash",
);
// a hand-added expense must keep the uploads list
await addOtherExpense({ date: "2026-12-01", branch: "whole", name: "Rent", amount: "1000" }, who, now);
ok("adding by hand keeps the uploads list", (await readOtherImports()).length === 1);
await removeOtherExpense(saved[0].id, "Typed twice", who, now);
const uid = good.ok ? good.upload.id : "";
ok("remove upload needs a reason", !(await removeOtherImport(uid, "x", who, now)).ok);
const rm = await removeOtherImport(uid, "Wrong branch", who, now);
const after = await readOtherExpenses();
ok(
  "remove upload: its counted rows removed (1 left), hand-added untouched, upload marked",
  rm.ok &&
    rm.removedCount === 1 &&
    after.filter((e) => e.importId === uid).every((e) => e.removed) &&
    after.find((e) => e.name === "Rent")!.removed === null &&
    (await readOtherImports())[0].removed?.reason === "Wrong branch",
);
ok("remove upload twice refused", !(await removeOtherImport(uid, "again", who, now)).ok);
