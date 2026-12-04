// Staff accounts — TEMPORARY STORE: data/staff.json (see lib/data/store.ts).
//
// Server only. Each person has a name, a username, a role (Super Admin,
// Branch Supervisor or Laundry Attendant; files saved before 2026-12-04 say
// "manager" / "cashier", read as Super Admin / Laundry Attendant and
// written in the new words at the next save), a home branch (not for
// Super Admin), an active flag and a hashed PIN. Username + PIN signs them in
// at /login; at the Register, Switch still picks a name and asks the PIN
// (and later the PIN clocks them in and out on the Staff page). Nobody is
// ever deleted, only deactivated, because sales keep pointing at who made
// them, so a deactivated person keeps their username too.
//
// Wrong PINs: 5 in a row lock that person for 5 minutes. The count is
// saved in the file, so restarting the server doesn't reset it.
import { randomBytes } from "node:crypto";
import { hashPin, verifyPin } from "@/lib/pin-hash";
import {
  hasHomeBranch,
  pinProblem,
  roleFromFile,
  staffNameProblem,
  suggestUsername,
  tidyName,
  tidyUsername,
  usernameProblem,
  type Role,
  type StaffAccount,
  type StaffMember,
} from "@/lib/staff-rules";
import { dataFile, readJson, runExclusive, writeJson } from "./store";

export const MAX_WRONG_PINS = 5;
export const LOCK_MINUTES = 5;

type StaffRecord = StaffMember & {
  /** lowercase, unique; see usernameProblem */
  username: string;
  pinHash: string;
  createdAt: string;
  wrongPins: number;
  /** ISO time until which PIN checks are refused, or null */
  lockedUntil: string | null;
};

const STAFF_FILE = dataFile("staff.json");

/**
 * Staff saved before usernames existed get one made from their name, in
 * file order, so everyone sees the same username until the next save
 * writes it into the file for good (every change saves the whole list).
 */
export function withUsernames(records: (Omit<StaffRecord, "username"> & { username?: string })[]): StaffRecord[] {
  const taken = new Set(records.map((r) => r.username).filter((u): u is string => Boolean(u)));
  return records.map((record) => {
    if (record.username) return record as StaffRecord;
    const username = suggestUsername(record.name, taken);
    taken.add(username);
    return { ...record, username };
  });
}

/** Old roles read as the new ones; home branch only for roles that have one */
export function withRoles<T extends { role: unknown; homeBranchId?: unknown }>(records: T[]): (T & { role: Role; homeBranchId: number | null })[] {
  return records.map((r) => {
    const role = roleFromFile(r.role);
    const home = typeof r.homeBranchId === "number" && hasHomeBranch(role) ? r.homeBranchId : null;
    return { ...r, role, homeBranchId: home };
  });
}

const readRecords = async () => withRoles(withUsernames(await readJson<StaffRecord[]>(STAFF_FILE, [])));
const toMember = ({ id, name, role, active, homeBranchId }: StaffRecord): StaffMember => ({
  id,
  name,
  role,
  active,
  homeBranchId,
});
const toAccount = (record: StaffRecord): StaffAccount => ({ ...toMember(record), username: record.username });
const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Everyone (active and not), A–Z. PIN hashes never leave this file. */
export async function listStaff(): Promise<StaffMember[]> {
  return (await readRecords()).map(toMember).sort((a, b) => a.name.localeCompare(b.name));
}

/** Same as listStaff plus usernames: for Settings only. */
export async function listStaffAccounts(): Promise<StaffAccount[]> {
  return (await readRecords()).map(toAccount).sort((a, b) => a.name.localeCompare(b.name));
}

export async function listActiveStaff(): Promise<StaffMember[]> {
  return (await listStaff()).filter((s) => s.active);
}

export async function getStaff(id: string): Promise<StaffMember | undefined> {
  const record = (await readRecords()).find((s) => s.id === id);
  return record && toMember(record);
}

export async function hasAnyStaff(): Promise<boolean> {
  return (await readRecords()).length > 0;
}

export type StaffResult = { ok: true; staff: StaffMember } | { ok: false; error: string };

function usernameIssue(records: StaffRecord[], username: string, exceptId?: string): string | null {
  const issue = usernameProblem(username);
  if (issue) return issue;
  if (records.some((s) => s.id !== exceptId && s.username === username)) {
    return `The username "${username}" is already used by someone else. Add a letter or number.`;
  }
  return null;
}

function checkNew(records: StaffRecord[], name: string, username: string, pin: string): string | null {
  const nameIssue = staffNameProblem(name);
  if (nameIssue) return nameIssue;
  if (records.some((s) => sameName(s.name, name))) {
    return `There is already someone called ${name}. Add a last initial, like "${name} R."`;
  }
  return usernameIssue(records, username) ?? pinProblem(pin);
}

function newRecord(name: string, username: string, role: Role, homeBranchId: number | null, pin: string, now: string): StaffRecord {
  return {
    id: randomBytes(8).toString("hex"),
    name,
    username,
    role,
    homeBranchId: hasHomeBranch(role) ? homeBranchId : null,
    active: true,
    pinHash: hashPin(pin),
    createdAt: now,
    wrongPins: 0,
    lockedUntil: null,
  };
}

/** Only works while nobody exists yet: the first-run screen. */
export function createFirstManager(rawName: unknown, rawUsername: unknown, pin: string, now: string): Promise<StaffResult> {
  return runExclusive<StaffResult>(async () => {
    const records = await readRecords();
    if (records.length > 0) return { ok: false, error: "The first Super Admin is already set up. Sign in instead." };
    const name = tidyName(rawName);
    const username = tidyUsername(rawUsername);
    const problem = checkNew(records, name, username, pin);
    if (problem) return { ok: false, error: problem };
    const record = newRecord(name, username, "admin", null, pin, now);
    await writeJson(STAFF_FILE, [record]);
    return { ok: true, staff: toMember(record) };
  });
}

/** `homeBranchId`: already checked against the branch list by the caller (ignored for Super Admin) */
export function addStaff(
  rawName: unknown,
  rawUsername: unknown,
  role: Role,
  homeBranchId: number | null,
  pin: string,
  now: string,
): Promise<StaffResult> {
  return runExclusive<StaffResult>(async () => {
    const records = await readRecords();
    const name = tidyName(rawName);
    const username = tidyUsername(rawUsername);
    const problem = checkNew(records, name, username, pin);
    if (problem) return { ok: false, error: problem };
    const record = newRecord(name, username, role, homeBranchId, pin, now);
    await writeJson(STAFF_FILE, [...records, record]);
    return { ok: true, staff: toMember(record) };
  });
}

/**
 * Rename, change username, role or home branch, or (de)activate. `actorId`
 * is the Super Admin making the change: they can't deactivate or demote
 * themselves, and the last active Super Admin can't be removed, so nobody
 * gets locked out of Settings. `homeBranchId` is checked by the caller.
 */
export function updateStaff(
  id: string,
  changes: { name?: unknown; username?: unknown; role?: Role; homeBranchId?: number | null; active?: boolean },
  actorId: string,
): Promise<StaffResult> {
  return runExclusive<StaffResult>(async () => {
    const records = await readRecords();
    const index = records.findIndex((s) => s.id === id);
    if (index === -1) return { ok: false, error: "That staff member was not found." };
    const current = records[index];
    const next: StaffRecord = { ...current };

    if (changes.name !== undefined) {
      const name = tidyName(changes.name);
      const issue = staffNameProblem(name);
      if (issue) return { ok: false, error: issue };
      if (records.some((s) => s.id !== id && sameName(s.name, name))) {
        return { ok: false, error: `There is already someone called ${name}.` };
      }
      next.name = name;
    }
    if (changes.username !== undefined) {
      const username = tidyUsername(changes.username);
      const issue = usernameIssue(records, username, id);
      if (issue) return { ok: false, error: issue };
      next.username = username;
    }
    if (changes.role !== undefined) next.role = changes.role;
    if (changes.homeBranchId !== undefined) next.homeBranchId = changes.homeBranchId;
    if (!hasHomeBranch(next.role)) next.homeBranchId = null;
    if (changes.active !== undefined) next.active = changes.active;

    const losingAdmin = current.role === "admin" && current.active && (next.role !== "admin" || !next.active);
    if (losingAdmin && id === actorId) {
      return { ok: false, error: "You can't remove your own Super Admin access. Ask another Super Admin." };
    }
    const otherActiveAdmins = records.filter((s) => s.id !== id && s.role === "admin" && s.active).length;
    if (losingAdmin && otherActiveAdmins === 0) {
      return { ok: false, error: "This is the only active Super Admin. Make someone else a Super Admin first." };
    }

    const updated = records.slice();
    updated[index] = next;
    await writeJson(STAFF_FILE, updated);
    return { ok: true, staff: toMember(next) };
  });
}

export function resetPin(id: string, pin: string): Promise<StaffResult> {
  return runExclusive<StaffResult>(async () => {
    const issue = pinProblem(pin);
    if (issue) return { ok: false, error: issue };
    const records = await readRecords();
    const index = records.findIndex((s) => s.id === id);
    if (index === -1) return { ok: false, error: "That staff member was not found." };
    const updated = records.slice();
    // A new PIN also clears any lockout
    updated[index] = { ...records[index], pinHash: hashPin(pin), wrongPins: 0, lockedUntil: null };
    await writeJson(STAFF_FILE, updated);
    return { ok: true, staff: toMember(updated[index]) };
  });
}

type PinCheck =
  | { ok: true; staff: StaffMember }
  | { ok: false; reason: "locked"; minutes: number }
  | { ok: false; reason: "wrong"; left: number }
  | { ok: false; reason: "nowLocked" };

/**
 * The PIN check for one record, inside the write queue. Counts wrong PINs
 * and locks that person for LOCK_MINUTES after MAX_WRONG_PINS.
 */
async function checkPinAt(records: StaffRecord[], index: number, pin: unknown, nowMs: number): Promise<PinCheck> {
  const record = records[index];
  if (record.lockedUntil && nowMs < Date.parse(record.lockedUntil)) {
    return { ok: false, reason: "locked", minutes: Math.ceil((Date.parse(record.lockedUntil) - nowMs) / 60_000) };
  }

  const given = typeof pin === "string" ? pin.trim() : "";
  const updated = records.slice();

  if (given && verifyPin(given, record.pinHash)) {
    if (record.wrongPins || record.lockedUntil) {
      updated[index] = { ...record, wrongPins: 0, lockedUntil: null };
      await writeJson(STAFF_FILE, updated);
    }
    return { ok: true, staff: toMember(record) };
  }

  const wrongPins = record.wrongPins + 1;
  const locks = wrongPins >= MAX_WRONG_PINS;
  updated[index] = {
    ...record,
    wrongPins: locks ? 0 : wrongPins,
    lockedUntil: locks ? new Date(nowMs + LOCK_MINUTES * 60_000).toISOString() : null,
  };
  await writeJson(STAFF_FILE, updated);
  return locks ? { ok: false, reason: "nowLocked" } : { ok: false, reason: "wrong", left: MAX_WRONG_PINS - wrongPins };
}

const tryAgainIn = (minutes: number) =>
  `Too many wrong PINs. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;

/**
 * Checks a PIN for one person picked from a list: Switch at the Register
 * and manager approvals. Says how many tries are left.
 */
export function checkStaffPin(id: unknown, pin: unknown, nowMs: number = Date.now()): Promise<StaffResult> {
  return runExclusive<StaffResult>(async () => {
    const records = await readRecords();
    const index = records.findIndex((s) => s.id === id);
    if (index === -1 || !records[index].active) return { ok: false, error: "Pick your name from the list." };

    const check = await checkPinAt(records, index, pin, nowMs);
    if (check.ok) return check;
    if (check.reason === "locked") return { ok: false, error: tryAgainIn(check.minutes) };
    if (check.reason === "nowLocked") {
      return { ok: false, error: `Wrong PIN. Locked for ${LOCK_MINUTES} minutes after ${MAX_WRONG_PINS} wrong tries.` };
    }
    return { ok: false, error: `Wrong PIN. ${check.left} ${check.left === 1 ? "try" : "tries"} left before it locks.` };
  });
}

export const WRONG_SIGN_IN_ERROR = "Wrong username or PIN.";

/**
 * Sign-in at /login. A wrong username and a wrong PIN get the same message,
 * so the screen doesn't tell a stranger which usernames exist. Only a
 * locked account says so (after 5 wrong PINs for that username).
 */
export function checkUsernamePin(rawUsername: unknown, pin: unknown, nowMs: number = Date.now()): Promise<StaffResult> {
  return runExclusive<StaffResult>(async () => {
    const username = tidyUsername(rawUsername);
    const records = await readRecords();
    const index = username ? records.findIndex((s) => s.username === username) : -1;
    if (index === -1 || !records[index].active) return { ok: false, error: WRONG_SIGN_IN_ERROR };

    const check = await checkPinAt(records, index, pin, nowMs);
    if (check.ok) return check;
    if (check.reason === "locked") return { ok: false, error: tryAgainIn(check.minutes) };
    if (check.reason === "nowLocked") {
      return { ok: false, error: `Too many wrong PINs. Locked for ${LOCK_MINUTES} minutes.` };
    }
    return { ok: false, error: WRONG_SIGN_IN_ERROR };
  });
}
