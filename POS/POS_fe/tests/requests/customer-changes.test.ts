// Change requests about a customer, and who sees Customers in the menu.
import { ok } from "@/tests/helpers/story";
import { requestLabel, targetDetail, targetKey, waitingFor, type ChangeRequest } from "@/lib/requests";
import { addRequest } from "@/lib/data/requests";
import { NAV_LINKS, linksFor } from "@/components/sidebar/nav-links";
import { PERMISSIONS } from "@/lib/permissions";

const peso = (n: number) => `₱${n.toFixed(2)}`;

// ---- rules for customer kinds
const edit = {
  kind: "customerEdit" as const,
  customerId: "c1",
  details: { name: "Ana Cruz", phone: "0917", location: "", email: "", notes: "VIP" },
};
ok(
  "one key per customer",
  targetKey(edit) === "customer:c1" &&
    targetKey({ kind: "customerArchive", customerId: "c1", archive: true }) === "customer:c1" &&
    targetKey({ kind: "customerTotals", customerId: "c1", orders: 1, spent: 1 }) === "customer:c1",
);
const w = (o: Partial<ChangeRequest>): ChangeRequest => ({
  id: "w",
  target: edit,
  summary: "",
  branchId: 1,
  branchName: "A",
  reason: "x",
  requestedBy: { id: "s", name: "S" },
  at: "",
  status: "waiting",
  closed: null,
  ...o,
});
ok(
  "customer: one waiting whatever the branch",
  !!waitingFor([w({ branchId: 1 })], { kind: "customerArchive", customerId: "c1", archive: true }, 2),
);
ok(
  "other kinds still per branch",
  !waitingFor([w({ branchId: 1, target: { kind: "refund", receiptNo: 3 } })], { kind: "refund", receiptNo: 3 }, 2),
);
ok(
  "labels",
  requestLabel(edit) === "Change customer details" &&
    requestLabel({ kind: "customerArchive", customerId: "c", archive: true }) === "Archive customer" &&
    requestLabel({ kind: "customerArchive", customerId: "c", archive: false }) === "Restore customer",
);
ok(
  "details detail",
  targetDetail(edit, peso) === 'Change to: Name "Ana Cruz", Phone "0917", Location (none), Email (none), Notes "VIP"',
);
ok(
  "totals detail",
  targetDetail({ kind: "customerTotals", customerId: "c", orders: 1, spent: 500 }, peso) ===
    "Before this POS: 1 order, ₱500.00",
);
ok("archive has no detail", targetDetail({ kind: "customerArchive", customerId: "c", archive: true }, peso) === null);
// store: duplicate across branches refused
const a1 = await addRequest({
  target: edit,
  summary: "Ana",
  branchId: 1,
  branchName: "A",
  reason: "New phone",
  requestedBy: { id: "s", name: "S" },
});
const a2 = await addRequest({
  target: { kind: "customerTotals", customerId: "c1", orders: 2, spent: 10 },
  summary: "Ana",
  branchId: 2,
  branchName: "B",
  reason: "Old system",
  requestedBy: { id: "t", name: "T" },
});
ok("store: second request for the same customer refused (other branch too)", a1.ok && !a2.ok);

ok(
  "menu: Customers for everyone",
  NAV_LINKS.find((l) => l.href === "/customers")?.access === "all" &&
    linksFor("attendant", []).some((l) => l.href === "/customers"),
);
ok(
  "Access Level wording",
  PERMISSIONS.find((p) => p.key === "customers")?.label.startsWith("Customers (edit, archive; everyone can see them"),
);
