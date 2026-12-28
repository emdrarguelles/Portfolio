// Customers: which rows show after a refused save.
import { same as eq } from "@/tests/helpers/story";
import { refusedFrom, showsRow, withoutRow } from "@/lib/customer-sheet";
import { saveCustomerChanges, readCustomers } from "@/lib/data/customers";
const by = { id: "1", name: "Test" };
const F = (name: string, phone: string) => ({ name, phone, location: "", email: "", notes: "" });
const good = await saveCustomerChanges(
  [
    { key: "new-1", id: null, fields: F("Ana Sample", "09000000101") },
    { key: "new-2", id: null, fields: F("Ben Sample", "09000000102") },
  ],
  by,
);
eq("two saved", good.ok, true);
const all = (await readCustomers()).map((c) => c.id);
eq("two customers", all.length, 2);
const show = (r: readonly string[], extra: string[] = []) => [...extra, ...all].filter((k) => showsRow(r, k));
const bad = (await saveCustomerChanges(
  [
    { key: "new-3", id: null, fields: F("No Phone", "") },
    { key: "new-4", id: null, fields: F("Same Phone", "09000000101") },
  ],
  by,
)) as any;
eq("refused", bad.ok, false);
let r = refusedFrom(bad.errors);
eq("both rows refused", [...r].sort(), ["new-3", "new-4"]);
eq("only the refused rows show", show(r, ["new-3", "new-4"]), ["new-3", "new-4"]);
r = withoutRow(r, "new-3");
eq("one removed: the other stays", show(r, ["new-4"]), ["new-4"]);
r = withoutRow(r, "new-4");
eq("last removed: full list back", show(r), all);
eq("removing a row that wasn't refused changes nothing", withoutRow(["a"], "b"), ["a"]);
eq("no row errors: every row shows", [show(refusedFrom(undefined)), show(refusedFrom({}))], [all, all]);
eq("nothing was saved by the refused save", (await readCustomers()).length, 2);
