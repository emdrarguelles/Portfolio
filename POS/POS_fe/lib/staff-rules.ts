// Staff rules that the browser can use too (no file access, no crypto):
// the PIN format, name checks and roles. The server checks them again.

/**
 * Roles (2026-12-04): Super Admin can do everything; Branch Supervisor and
 * Laundry Attendant can do what every staff member can (Register, Cash
 * Drawer, Transactions, clocking in) plus what a Super Admin ticks for
 * their role in Settings → Access Level (lib/permissions.ts). Saved before then:
 * "manager" = Super Admin, "cashier" = Laundry Attendant (roleFromFile).
 */
export type Role = "admin" | "supervisor" | "attendant";

export const ROLES: readonly Role[] = ["admin", "supervisor", "attendant"];

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Super Admin",
  supervisor: "Branch Supervisor",
  attendant: "Laundry Attendant",
};

/** Roles saved before 2026-12-04 read as the new ones */
export function roleFromFile(raw: unknown): Role {
  if (raw === "manager") return "admin";
  if (raw === "cashier") return "attendant";
  return isRole(raw) ? raw : "attendant";
}

/** Super Admins work on every branch; the other roles have one home branch */
export const hasHomeBranch = (role: Role) => role !== "admin";

/**
 * Whose card a branch's Staff page shows, and who may clock in there:
 * Super Admins everywhere; others at their home branch; no home branch yet:
 * every branch (until a Super Admin picks one).
 */
export const worksAt = (person: { role: Role; homeBranchId: number | null }, branchId: number): boolean =>
  person.role === "admin" || person.homeBranchId === null || person.homeBranchId === branchId;

/** "Ana works at RLC Tower 1. Clock in on a tablet there." (null = may clock in here) */
export function clockInBranchProblem(
  person: { name: string; role: Role; homeBranchId: number | null },
  branchId: number,
  branchName: (id: number) => string,
): string | null {
  if (worksAt(person, branchId)) return null;
  return `${person.name} works at ${branchName(person.homeBranchId!)}. Clock in on a tablet there.`;
}

/** What every page and receipt needs to know about a staff member (never the PIN). */
export type StaffMember = {
  id: string;
  name: string;
  role: Role;
  active: boolean;
  /** Branch Supervisor / Laundry Attendant: their branch (null = not picked yet). Always null for Super Admin. */
  homeBranchId: number | null;
};

/** Who did something, stored on sales, parked orders, refunds and cancels. */
export type StaffRef = { id: string; name: string };

export const STAFF_NAME_MIN = 2;
export const STAFF_NAME_MAX = 40;

/** 4 digits, not starting with 0. */
export function pinProblem(pin: string): string | null {
  return /^[1-9]\d{3}$/.test(pin) ? null : "A PIN is 4 digits and can't start with 0.";
}

export function tidyName(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

export function staffNameProblem(name: string): string | null {
  if (name.length < STAFF_NAME_MIN) return "Enter a name (at least 2 letters).";
  if (name.length > STAFF_NAME_MAX) return `Keep the name under ${STAFF_NAME_MAX} characters.`;
  return null;
}

export const isRole = (value: unknown): value is Role =>
  value === "admin" || value === "supervisor" || value === "attendant";

/**
 * A staff member plus their sign-in username. Only Settings gets this; pages
 * that list staff for the Register (Switch) keep using StaffMember, so
 * usernames aren't sent to the till.
 */
export type StaffAccount = StaffMember & { username: string };

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;

/** Usernames are compared and stored in lowercase, without spaces around them. */
export function tidyUsername(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

/** Lowercase letters, numbers and dots; starts and ends with a letter or number; no "..". */
export function usernameProblem(username: string): string | null {
  const shape = /^[a-z0-9](?:[a-z0-9.]*[a-z0-9])?$/;
  if (
    username.length < USERNAME_MIN ||
    username.length > USERNAME_MAX ||
    !shape.test(username) ||
    username.includes("..")
  ) {
    return `A username is ${USERNAME_MIN}–${USERNAME_MAX} characters: lowercase letters, numbers and dots, like "maria.r".`;
  }
  return null;
}

/**
 * A username made from a name, for staff saved before usernames existed:
 * first word + "." + first letter of the last word ("Juan Dela Cruz" →
 * "juan.c"). Adds 2, 3, … if it's already taken.
 */
export function suggestUsername(name: string, taken: ReadonlySet<string>): string {
  const words = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // "Peña" → "Pena"
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  let base = words[0] ?? "staff";
  if (words.length > 1) base = `${base.slice(0, USERNAME_MAX - 2)}.${words[words.length - 1][0]}`;
  base = base.slice(0, USERNAME_MAX);
  if (base.length < USERNAME_MIN) base = base.padEnd(USERNAME_MIN, "1"); // "Al" → "al1"

  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) {
    const suffix = String(n);
    const candidate = base.slice(0, USERNAME_MAX - suffix.length).replace(/\.$/, "") + suffix;
    if (!taken.has(candidate)) return candidate;
  }
}

/**
 * The most a PIN box takes where someone types their PIN (sign in, Switch,
 * Change user, clock in / out, approvals). More than the 4 a PIN really
 * has, so the box never gives the length away; the server checks it.
 * (Where a PIN is chosen, Settings and the first Super Admin, the boxes
 * still say and stop at 4.)
 */
export const PIN_BOX_MAX = 8;
