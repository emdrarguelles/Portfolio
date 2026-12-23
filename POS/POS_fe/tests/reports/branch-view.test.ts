// Reports open on All branches for Super Admins, on their own branch for others.
import { ok } from "@/tests/helpers/story";
import { pickBranchView, reportsBranchParam } from "@/lib/branch-view";

const branches = [
  { id: 1, name: "A" },
  { id: 2, name: "B" },
] as never;
const view = (raw: unknown, role: string, home: number | null = null) =>
  pickBranchView(reportsBranchParam(raw, { role } as never), { role, homeBranchId: home } as never, branches, 1);
ok("Super Admin, nothing picked: All branches", view(undefined, "admin") === "all" && view("", "admin") === "all");
ok("Super Admin picks a branch: that branch", view("2", "admin") === 2 && view(["2"], "admin") === 2);
ok("Super Admin picks All: All", view("all", "admin") === "all");
ok(
  "Supervisor: own branch, can't pick All",
  view(undefined, "supervisor", 2) === 2 && view("all", "supervisor", 2) === 2,
);
ok("Attendant: the tablet's branch", view(undefined, "attendant") === 1);
ok(
  "other pages keep the tablet's branch for Super Admins",
  pickBranchView(undefined, { role: "admin", homeBranchId: null } as never, branches, 1) === 1,
);
