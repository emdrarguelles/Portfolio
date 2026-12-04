// Sign-in sessions — TEMPORARY STORE: data/sessions.json. Server only.
//
// Signing in creates a long random code. The browser keeps it in a cookie;
// this file keeps only a hash of it (so a copied file can't be used to sign
// in) with who it belongs to and when it ends. Every page and action looks
// the code up here, so ending a session takes effect immediately.
import { createHash, randomBytes } from "node:crypto";
import type { StaffMember } from "@/lib/staff-rules";
import { getStaff } from "./staff";
import { dataFile, readJson, runExclusive, writeJson } from "./store";

export const SESSION_HOURS = 12;

type Session = {
  tokenHash: string;
  staffId: string;
  createdAt: string;
  expiresAt: string;
};

const SESSIONS_FILE = dataFile("sessions.json");
const readSessions = () => readJson<Session[]>(SESSIONS_FILE, []);
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Starts a session and returns the code to put in the cookie. */
export function createSession(staffId: string, nowMs: number = Date.now()): Promise<{ token: string; expiresAt: Date }> {
  return runExclusive(async () => {
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(nowMs + SESSION_HOURS * 3_600_000);
    // Drop ended sessions while we're here, so the file doesn't grow forever
    const live = (await readSessions()).filter((s) => Date.parse(s.expiresAt) > nowMs);
    live.push({ tokenHash: hashToken(token), staffId, createdAt: new Date(nowMs).toISOString(), expiresAt: expiresAt.toISOString() });
    await writeJson(SESSIONS_FILE, live);
    return { token, expiresAt };
  });
}

/** Who this cookie belongs to, or null if it's unknown, ended, or the person was deactivated. */
export async function getSessionStaff(token: string | undefined, nowMs: number = Date.now()): Promise<StaffMember | null> {
  if (!token) return null;
  const tokenHash = hashToken(token);
  const session = (await readSessions()).find((s) => s.tokenHash === tokenHash);
  if (!session || Date.parse(session.expiresAt) <= nowMs) return null;
  const staff = await getStaff(session.staffId);
  return staff && staff.active ? staff : null;
}

export function deleteSession(token: string): Promise<void> {
  return runExclusive(async () => {
    const tokenHash = hashToken(token);
    const sessions = await readSessions();
    const kept = sessions.filter((s) => s.tokenHash !== tokenHash);
    if (kept.length !== sessions.length) await writeJson(SESSIONS_FILE, kept);
  });
}

/** Signs someone out everywhere (used when they're deactivated or their PIN is reset). */
export function deleteSessionsFor(staffId: string): Promise<void> {
  return runExclusive(async () => {
    const sessions = await readSessions();
    const kept = sessions.filter((s) => s.staffId !== staffId);
    if (kept.length !== sessions.length) await writeJson(SESSIONS_FILE, kept);
  });
}
