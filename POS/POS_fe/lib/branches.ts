// Branches (shared rules, no file access): the shop's branches as edited in
// Settings → Branches (name, optional address lines, hidden), and which one
// a tablet is. Each tablet remembers its own branch (a cookie, set by a
// manager on that tablet); store and cookie: lib/data/branches.ts
// (data/branches.json). Sales, parked orders, time records and Cash Drawer
// entries keep the branch id and the name it had when they were made.
// Branches are never deleted (old records point at them), only hidden; a
// hidden branch can't be a tablet's branch.
import { ROLE_LABEL } from "./staff-rules";
import { addressLines } from "./company";

export type Branch = {
  id: number;
  name: string;
  /** Printed on slips instead of the Business Details address; [] = use that */
  address: string[];
  hidden?: boolean;
};

export const BRANCHES_MAX = 10;
export const BRANCH_NAME_MIN = 2;
export const BRANCH_NAME_MAX = 40;
export const BRANCH_ADDRESS_LINES_MAX = 4;
export const BRANCH_ADDRESS_LINE_MAX = 80;

/** Shown wherever a tablet has no branch yet; the server refuses with it too */
export const NO_BRANCH_ERROR = "Pick this tablet's branch first (a Super Admin does this in Settings → Branches).";

const tidy = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");

/** The branches a tablet can be set to, in list order */
export const shownBranches = (branches: readonly Branch[]) => branches.filter((b) => !b.hidden);

/** The tablet's branch from its saved id; null = none, unknown or hidden */
export function branchFromId(branches: readonly Branch[], raw: unknown): Branch | null {
  const id = typeof raw === "number" ? raw : typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : NaN;
  return branches.find((b) => b.id === id && !b.hidden) ?? null;
}

/**
 * A staff member's home branch from Settings → Password & PIN Codes. Super
 * Admin: none. Branch Supervisor / Laundry Attendant: one shown branch
 * (their current one is kept even if it was hidden since).
 */
export function pickHomeBranch(
  isAdminRole: boolean,
  raw: unknown,
  branches: readonly Branch[],
  currentHomeId: number | null = null,
  attendant: string = ROLE_LABEL.attendant,
): { ok: true; id: number | null } | { ok: false; error: string } {
  if (isAdminRole) return { ok: true, id: null };
  if (raw === "" || raw === null || raw === undefined) {
    return { ok: false, error: `Pick a home branch. Branch Supervisors and ${attendant}s work at one branch.` };
  }
  if (currentHomeId !== null && String(raw) === String(currentHomeId)) return { ok: true, id: currentHomeId };
  const branch = branchFromId(branches, raw);
  return branch
    ? { ok: true, id: branch.id }
    : { ok: false, error: "That branch is hidden or gone. Pick another home branch." };
}

/** A saved file → branches (anything unreadable dropped); null = use the starting list */
export function branchesFromFile(raw: unknown): Branch[] | null {
  const list = (raw as { branches?: unknown } | null)?.branches;
  if (!Array.isArray(list)) return null;
  const out: Branch[] = [];
  for (const b of list) {
    const r = (typeof b === "object" && b !== null ? b : {}) as Record<string, unknown>;
    if (typeof r.id !== "number" || typeof r.name !== "string") continue;
    const address = Array.isArray(r.address) ? r.address.filter((l): l is string => typeof l === "string") : [];
    out.push({ id: r.id, name: r.name, address, ...(r.hidden === true ? { hidden: true } : {}) });
  }
  return out.length > 0 ? out : null;
}

/** One row of the editor: id null = new; address = the box's text */
export type BranchDraft = { id: number | null; name: string; address: string; hidden: boolean };

type Checked = { ok: true; branches: Branch[] } | { ok: false; error: string };

const RELOAD = "Reload the page and try again.";

/**
 * Checks the whole list (the page saves it in one go). Every saved branch
 * must still be there; new ones get the next free id and can't start
 * hidden. Names are unique; at least one branch stays shown.
 */
export function checkBranchesDraft(raw: unknown, before: readonly Branch[]): Checked {
  if (!Array.isArray(raw)) return { ok: false, error: RELOAD };
  if (raw.length > BRANCHES_MAX) return { ok: false, error: `Up to ${BRANCHES_MAX} branches.` };
  const out: Branch[] = [];
  let nextId = Math.max(0, ...before.map((b) => b.id)) + 1;
  for (const [i, rawRow] of raw.entries()) {
    const r = (typeof rawRow === "object" && rawRow !== null ? rawRow : {}) as Record<string, unknown>;
    if (typeof r.hidden !== "boolean" || (r.address !== undefined && typeof r.address !== "string")) {
      return { ok: false, error: RELOAD };
    }
    const name = tidy(r.name);
    if (name.length < BRANCH_NAME_MIN || name.length > BRANCH_NAME_MAX) {
      return {
        ok: false,
        error: `Branch ${i + 1}: type a name of ${BRANCH_NAME_MIN} to ${BRANCH_NAME_MAX} characters.`,
      };
    }
    if (out.some((b) => b.name.toLowerCase() === name.toLowerCase())) {
      return { ok: false, error: `Two branches are called "${name}". Give each a different name.` };
    }
    const address = addressLines(r.address);
    if (address.length > BRANCH_ADDRESS_LINES_MAX) {
      return { ok: false, error: `${name}: keep the address to ${BRANCH_ADDRESS_LINES_MAX} lines or fewer.` };
    }
    const longLine = address.findIndex((l) => l.length > BRANCH_ADDRESS_LINE_MAX);
    if (longLine !== -1) {
      return {
        ok: false,
        error: `${name}, address line ${longLine + 1}: keep it under ${BRANCH_ADDRESS_LINE_MAX} characters.`,
      };
    }
    let id: number;
    if (r.id === null || r.id === undefined) {
      if (r.hidden) return { ok: false, error: `${name}: a new branch can't start hidden; remove it instead.` };
      id = nextId++;
    } else {
      if (typeof r.id !== "number" || !before.some((b) => b.id === r.id) || out.some((b) => b.id === r.id)) {
        return { ok: false, error: RELOAD };
      }
      id = r.id;
    }
    out.push({ id, name, address, ...(r.hidden ? { hidden: true } : {}) });
  }
  if (before.some((b) => !out.some((o) => o.id === b.id))) return { ok: false, error: RELOAD };
  if (shownBranches(out).length === 0) return { ok: false, error: "Keep at least one branch shown." };
  return { ok: true, branches: out };
}

const addressText = (lines: readonly string[]) => (lines.length > 0 ? lines.join(", ") : "none");

/** What changed, in words, for the history */
export function branchesChanges(before: readonly Branch[], after: readonly Branch[]): string[] {
  const out: string[] = [];
  for (const b of after) {
    const old = before.find((o) => o.id === b.id);
    if (!old) {
      out.push(`Added branch ${b.name}${b.address.length > 0 ? ` (address: ${addressText(b.address)})` : ""}`);
      continue;
    }
    if (old.name !== b.name) out.push(`${old.name} renamed to ${b.name}`);
    if (old.address.join("\n") !== b.address.join("\n")) {
      out.push(`${b.name} address: ${addressText(old.address)} → ${addressText(b.address)}`);
    }
    if (!old.hidden && b.hidden) out.push(`${b.name} hidden`);
    if (old.hidden && !b.hidden) out.push(`${b.name} shown again`);
  }
  const oldOrder = before.map((b) => b.id).join(",");
  const newOrder = after
    .map((b) => b.id)
    .filter((id) => before.some((b) => b.id === id))
    .join(",");
  if (oldOrder !== newOrder) out.push("Branches reordered");
  return out;
}

/** The address a slip prints: the branch's own, else the business address */
export const slipAddress = (business: readonly string[], branch: readonly string[] | undefined): readonly string[] =>
  branch && branch.length > 0 ? branch : business;
