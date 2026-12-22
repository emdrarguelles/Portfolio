// data/permissions.json (server only): what a Super Admin ticked for Branch
// Supervisor and Laundry Attendant in Settings → Access Level, and the change
// history. Before the first save nobody but Super Admin has any row.
// Rules: lib/permissions.ts.
import { checkGrantsDraft, grantsChanges, grantsFromFile, type Grants } from "@/lib/permissions";
import type { StaffRef } from "@/lib/staff-rules";
import { readShopWords } from "./demo-shop";
import { dataFile, readJson, runExclusive, writeJson } from "./store";

export const PERMISSIONS_FILE = dataFile("permissions.json");

export type PermissionEdit = { at: string; by: StaffRef; changes: string[] };

const readFile = () => readJson<unknown>(PERMISSIONS_FILE, null);

const historyOf = (raw: unknown): PermissionEdit[] => {
  const h = (raw as { history?: unknown } | null)?.history;
  return Array.isArray(h) ? (h as PermissionEdit[]) : [];
};

export async function readPermissionsFile(): Promise<{ grants: Grants; history: PermissionEdit[] }> {
  const raw = await readFile();
  return { grants: grantsFromFile(raw), history: historyOf(raw) };
}

export const readGrants = async () => grantsFromFile(await readFile());

export type GrantsSaveResult = { ok: true; message: string } | { ok: false; error: string };

export function saveGrants(raw: unknown, by: StaffRef, now: Date = new Date()): Promise<GrantsSaveResult> {
  return runExclusive<GrantsSaveResult>(async () => {
    const file = await readFile();
    const checked = checkGrantsDraft(raw);
    if (!checked.ok) return checked;
    const changes = grantsChanges(grantsFromFile(file), checked.grants, (await readShopWords()).roleLabel);
    if (changes.length === 0) return { ok: false, error: "Nothing was changed." };
    await writeJson(PERMISSIONS_FILE, {
      grants: checked.grants,
      history: [...historyOf(file), { at: now.toISOString(), by, changes }],
    });
    return { ok: true, message: "Saved. The new ticks apply from the next page each person opens." };
  });
}
