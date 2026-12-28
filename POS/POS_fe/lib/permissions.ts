// Who may do what (shared rules, no file access): Settings → Access Level. Each
// row is something only a Super Admin could do before 2026-12-04. Super
// Admin always has every row; a Super Admin ticks rows for Branch
// Supervisor and Laundry Attendant (none to start). Payroll and Pay info,
// Documents, Items and Settings stay Super Admin only (shown greyed out).
// What every staff member can do (Register, Cash Drawer, Transactions,
// clocking in, seeing Inventory stock and recording a restock) needs no tick. A Branch Supervisor sees only their home
// branch wherever they go (lib/branch-view.ts). Store:
// lib/data/permissions.ts (data/permissions.json).
import { ROLE_LABEL, type Role, type StaffMember } from "./staff-rules";

export const PERMISSIONS = [
  { key: "dashboard", label: "Dashboard" },
  { key: "reports", label: "Reports" },
  {
    key: "inventory",
    label: "Inventory: cost and stock value, used / waste, stock counts, products and Low at, Link Add-ons",
  },
  {
    key: "customers",
    label: "Customers (edit, archive; everyone can see them and ask for changes; shared by all branches)",
  },
  { key: "transactionsCsv", label: "Transactions: Download CSV" },
  { key: "linkWalkIns", label: "Transactions: link Walk-in sales to a customer, and undo it" },
  { key: "drawerCsv", label: "Cash Drawer: Download CSVs" },
  { key: "timeRecords", label: "Staff: Time Records (fix, add, remove) and Schedules" },
  { key: "staffHours", label: "Staff: hours over a date range, and Download staff hours CSV" },
  {
    key: "approve",
    label:
      "Approve with a PIN: refunds, cancelling parked orders, changing or deleting Cash Drawer entries (at their home branch)",
  },
  { key: "help", label: "Help" },
] as const;

export type Permission = (typeof PERMISSIONS)[number]["key"];

/** Rows shown greyed out: Super Admin only, can't be ticked for anyone else */
export const ADMIN_ONLY_AREAS = ["Payroll and Pay info", "Documents", "Items", "Settings"] as const;

/** The roles a Super Admin ticks for */
export type GrantedRole = Exclude<Role, "admin">;
export const GRANTED_ROLES: readonly GrantedRole[] = ["supervisor", "attendant"];

export type Grants = Record<GrantedRole, Permission[]>;

export const NO_GRANTS: Grants = { supervisor: [], attendant: [] };

const KEYS: readonly string[] = PERMISSIONS.map((p) => p.key);
export const isPermission = (v: unknown): v is Permission => typeof v === "string" && KEYS.includes(v);

/** Ticks in list order, unknown ones dropped, no repeats */
const tidy = (raw: unknown): Permission[] =>
  Array.isArray(raw) ? PERMISSIONS.map((p) => p.key).filter((k) => raw.includes(k)) : [];

/** The saved ticks (anything unreadable = none) */
export function grantsFromFile(raw: unknown): Grants {
  const g = (raw && typeof raw === "object" ? (raw as { grants?: unknown }).grants : null) as Record<
    string,
    unknown
  > | null;
  if (!g || typeof g !== "object") return { supervisor: [], attendant: [] };
  return { supervisor: tidy(g.supervisor), attendant: tidy(g.attendant) };
}

/** Checks what the page sent: an object with a list per role of known rows only */
export function checkGrantsDraft(raw: unknown): { ok: true; grants: Grants } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object")
    return { ok: false, error: "Something went wrong. Reload the page and try again." };
  const r = raw as Record<string, unknown>;
  for (const role of GRANTED_ROLES) {
    const list = r[role];
    if (!Array.isArray(list) || !list.every(isPermission)) {
      return { ok: false, error: "Something went wrong. Reload the page and try again." };
    }
  }
  return { ok: true, grants: { supervisor: tidy(r.supervisor), attendant: tidy(r.attendant) } };
}

const labelOf = (key: Permission) => PERMISSIONS.find((p) => p.key === key)!.label.split(" (")[0];

/** History lines: "Branch Supervisor: ticked Dashboard; unticked Help" */
export function grantsChanges(before: Grants, after: Grants, roleLabel: Record<Role, string> = ROLE_LABEL): string[] {
  const lines: string[] = [];
  for (const role of GRANTED_ROLES) {
    // In table order
    const added = tidy(after[role])
      .filter((k) => !before[role].includes(k))
      .map(labelOf);
    const removed = tidy(before[role])
      .filter((k) => !after[role].includes(k))
      .map(labelOf);
    const parts = [
      ...(added.length ? [`ticked ${added.join(", ")}`] : []),
      ...(removed.length ? [`unticked ${removed.join(", ")}`] : []),
    ];
    if (parts.length) lines.push(`${roleLabel[role]}: ${parts.join("; ")}`);
  }
  return lines;
}

/** Everything this person may do (Super Admin: every row) */
export function permissionsOf(staff: Pick<StaffMember, "role">, grants: Grants): Permission[] {
  return staff.role === "admin" ? PERMISSIONS.map((p) => p.key) : grants[staff.role].slice();
}

export const can = (staff: Pick<StaffMember, "role">, grants: Grants, key: Permission): boolean =>
  staff.role === "admin" || grants[staff.role].includes(key);

/**
 * May this person approve a refund or a cancelled parked order made at
 * `branchId`? Super Admin anywhere; others with the "approve" tick, only at
 * their home branch.
 */
export function approvalProblem(
  person: Pick<StaffMember, "role" | "active" | "name" | "homeBranchId"> | undefined,
  grants: Grants,
  branchId: number,
  branchName: (id: number) => string,
): string | null {
  if (!person || !person.active || !can(person, grants, "approve")) return "Pick the approving person from the list.";
  if (person.role !== "admin" && person.homeBranchId !== branchId) {
    return person.homeBranchId === null
      ? `${person.name} has no home branch yet, so can't approve. A Super Admin picks it in Settings → Password & PIN Codes.`
      : `${person.name} can approve only at ${branchName(person.homeBranchId)}. Pick someone from this branch.`;
  }
  return null;
}

/** Who goes in an approver list for a branch (null = any branch, e.g. Transactions under All branches) */
export function approversFor<T extends Pick<StaffMember, "role" | "active" | "homeBranchId">>(
  staff: readonly T[],
  grants: Grants,
  branchId: number | null,
): T[] {
  return staff.filter(
    (s) =>
      s.active && can(s, grants, "approve") && (s.role === "admin" || branchId === null || s.homeBranchId === branchId),
  );
}
