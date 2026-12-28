// Who is signed in — server only. Every page, Server Action and route that
// reads or changes data calls one of these. (proxy.ts only does a quick
// "is there a cookie at all" check; THIS is the real check.)
//
//   requireStaff()           → anyone signed in, else off to the sign-in page
//   requireAdmin()           → Super Admin only (Payroll, Documents, Items,
//                              Settings); others are sent to Staff
//   requirePermission(key)   → Super Admin, or a role ticked for that row in
//                              Settings → Access Level (lib/permissions.ts)
//   staffForAction(role?)    → for Server Actions and routes: returns null
//   staffWithPermission(key)   instead of redirecting, so they can answer
//                              with a message
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSession, deleteSession, getSessionStaff, SESSION_HOURS } from "@/lib/data/sessions";
import { readGrants } from "@/lib/data/permissions";
import { can, type Permission } from "@/lib/permissions";
import type { Role, StaffMember } from "@/lib/staff-rules";

export const SESSION_COOKIE = "pos_session";

/** Where signed-out visitors go */
export const SIGN_IN_PAGE = "/login";

/** Where each role lands after signing in (the others clock in on Staff, then open the Register) */
export const HOME_FOR: Record<Role, string> = { admin: "/dashboard", supervisor: "/staff", attendant: "/staff" };

export async function getCurrentStaff(): Promise<StaffMember | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return getSessionStaff(token);
}

export async function requireStaff(): Promise<StaffMember> {
  const staff = await getCurrentStaff();
  if (!staff) redirect(SIGN_IN_PAGE);
  return staff;
}

export async function requireAdmin(): Promise<StaffMember> {
  const staff = await requireStaff();
  if (staff.role !== "admin") redirect(HOME_FOR.attendant);
  return staff;
}

export async function requirePermission(key: Permission): Promise<StaffMember> {
  const staff = await requireStaff();
  if (!can(staff, await readGrants(), key)) redirect(HOME_FOR.attendant);
  return staff;
}

export async function staffForAction(role?: Role): Promise<StaffMember | null> {
  const staff = await getCurrentStaff();
  if (!staff || (role && staff.role !== role)) return null;
  return staff;
}

export async function staffWithPermission(key: Permission): Promise<StaffMember | null> {
  const staff = await getCurrentStaff();
  return staff && can(staff, await readGrants(), key) ? staff : null;
}

export const SIGNED_OUT_ERROR = "Your sign-in has ended. Sign in again to continue.";
export const ADMIN_ONLY_ERROR = "Only a Super Admin can do this.";
export const NOT_TICKED_ERROR =
  "Your role can't do this. A Super Admin can tick it for your role in Settings → Access Level.";

/** Starts a session and sets the cookie (call from a Server Action). */
export async function startSession(staffId: string): Promise<void> {
  const { token, expiresAt } = await createSession(staffId);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, // page scripts can't read it
    sameSite: "lax", // not sent with requests started by other websites
    secure: process.env.NODE_ENV === "production", // https only once deployed
    path: "/",
    expires: expiresAt,
    maxAge: SESSION_HOURS * 3600,
  });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(token);
  jar.delete(SESSION_COOKIE);
}
