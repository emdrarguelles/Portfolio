"use server";
// Sign in / sign out / first manager. Checked on the server; the browser
// only ever sends a username (or, for Switch, a staff id) and a PIN.
//
// (A "use server" file may only export async functions; types are fine.)
import { redirect } from "next/navigation";
import { endSession, HOME_FOR, SIGN_IN_PAGE, startSession } from "@/lib/auth";
import { checkStaffPin, checkUsernamePin, createFirstManager } from "@/lib/data/staff";
import { pinProblem } from "@/lib/staff-rules";

export type SignInResult = { ok: true; home: string } | { ok: false; error: string };

/** /login: username + PIN. */
export async function signInAction(username: unknown, pin: unknown): Promise<SignInResult> {
  const result = await checkUsernamePin(username, pin);
  if (!result.ok) return result;
  await startSession(result.staff.id);
  return { ok: true, home: HOME_FOR[result.staff.role] };
}

/**
 * Switch cashier: hands the till to the next person ONLY if their PIN is
 * right. Until then the current person stays signed in, so a cancelled or
 * failed switch never leaves the till signed out.
 */
export async function switchCashierAction(staffId: unknown, pin: unknown): Promise<SignInResult> {
  const result = await checkStaffPin(staffId, pin);
  if (!result.ok) return result; // the current person is still signed in
  await endSession(); // ends the previous person's session…
  await startSession(result.staff.id); // …and starts the next person's
  return { ok: true, home: HOME_FOR[result.staff.role] };
}

/** Only works while there are no staff at all (first run). */
export async function createFirstManagerAction(
  name: unknown,
  username: unknown,
  pin: unknown,
  confirm: unknown,
): Promise<SignInResult> {
  const p = typeof pin === "string" ? pin.trim() : "";
  const issue = pinProblem(p);
  if (issue) return { ok: false, error: issue };
  if (p !== (typeof confirm === "string" ? confirm.trim() : "")) {
    return { ok: false, error: "The two PINs don't match." };
  }
  const result = await createFirstManager(name, username, p, new Date().toISOString());
  if (!result.ok) return result;
  await startSession(result.staff.id);
  return { ok: true, home: HOME_FOR.manager };
}

/** Ends the session and goes to the sign-in page. */
export async function signOutAction(): Promise<void> {
  await endSession();
  redirect(SIGN_IN_PAGE);
}
