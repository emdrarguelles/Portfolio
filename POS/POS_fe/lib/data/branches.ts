// data/branches.json (server only): the branch list (Settings → Branches)
// and its change history, plus "this tablet's branch", remembered in a
// cookie on each tablet (set by a manager there; nothing about it is saved
// on the server). Rules: lib/branches.ts. Before the first save, reads give
// the starting list (the two branches that used to be written in the code).
import { cookies } from "next/headers";
import {
  NO_BRANCH_ERROR,
  branchesChanges,
  branchesFromFile,
  branchFromId,
  checkBranchesDraft,
  shownBranches,
  type Branch,
} from "@/lib/branches";
import { pickBranchView, type BranchView, type BranchViewer } from "@/lib/branch-view";
import type { StaffRef } from "@/lib/staff-rules";
import { dataFile, readJson, runExclusive, writeJson } from "./store";

export const BRANCHES_FILE = dataFile("branches.json");

/** Before anything is saved (ids match the sales, shifts and drawer entries already made) */
export const SEED_BRANCHES: Branch[] = [
  { id: 1, name: "RLC Tower 1", address: [] },
  { id: 2, name: "Yellow City Tower 1", address: [] },
];

export type BranchEdit = { at: string; by: StaffRef; changes: string[] };

const readFile = () => readJson<unknown>(BRANCHES_FILE, null);

const historyOf = (raw: unknown): BranchEdit[] => {
  const h = (raw as { history?: unknown } | null)?.history;
  return Array.isArray(h) ? (h as BranchEdit[]) : [];
};

/** Every branch (hidden ones included) and the history, oldest first */
export async function readBranchesFile(): Promise<{ branches: Branch[]; history: BranchEdit[] }> {
  const raw = await readFile();
  return { branches: branchesFromFile(raw) ?? SEED_BRANCHES, history: historyOf(raw) };
}

export const readBranches = async () => (await readBranchesFile()).branches;

export type BranchSaveResult = { ok: true; message: string } | { ok: false; error: string };

export function saveBranches(raw: unknown, by: StaffRef, now: Date = new Date()): Promise<BranchSaveResult> {
  return runExclusive<BranchSaveResult>(async () => {
    const file = await readFile();
    const before = branchesFromFile(file) ?? SEED_BRANCHES;
    const checked = checkBranchesDraft(raw, before);
    if (!checked.ok) return checked;
    const changes = branchesChanges(before, checked.branches);
    if (changes.length === 0) return { ok: false, error: "Nothing was changed." };
    await writeJson(BRANCHES_FILE, {
      branches: checked.branches,
      history: [...historyOf(file), { at: now.toISOString(), by, changes }],
    });
    return { ok: true, message: "Branches saved." };
  });
}

// ---------- This tablet's branch (cookie) ----------

export const BRANCH_COOKIE = "pos_branch";
/** The longest browsers keep a cookie (400 days); renewed on every sale, park, clock-in and drawer entry */
const COOKIE_DAYS = 400;

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: COOKIE_DAYS * 24 * 3600,
};

/** This tablet's branch; null = not picked yet, or that branch is now hidden */
export async function readTabletBranch(): Promise<Branch | null> {
  const id = (await cookies()).get(BRANCH_COOKIE)?.value;
  if (!id) return null;
  return branchFromId(await readBranches(), id);
}

/**
 * For Server Actions that save something under the branch: this tablet's
 * branch (null = refuse with NO_BRANCH_ERROR), and the cookie renewed so
 * a tablet in daily use never loses it.
 */
export async function branchForAction(): Promise<Branch | null> {
  const branch = await readTabletBranch();
  if (branch) (await cookies()).set(BRANCH_COOKIE, String(branch.id), cookieOptions);
  return branch;
}

/** Sets this tablet's branch (call from a manager's Server Action). null = that branch can't be picked. */
export async function setTabletBranch(rawId: unknown): Promise<Branch | null> {
  const branch = branchFromId(shownBranches(await readBranches()), rawId);
  if (branch) (await cookies()).set(BRANCH_COOKIE, String(branch.id), cookieOptions);
  return branch;
}

// ---------- Which branch a page shows ----------

export type BranchViewInfo = {
  /** null = no branch to show: an attendant on a tablet with no branch (show the notice) */
  view: BranchView | null;
  branches: Branch[];
  tabletBranchId: number | null;
};

/** For the Cash Drawer, Dashboard, Transactions and Time Records: ?branch read with lib/branch-view.ts rules */
export async function readBranchView(raw: unknown, viewer: BranchViewer): Promise<BranchViewInfo> {
  const [branches, tablet] = await Promise.all([readBranches(), readTabletBranch()]);
  const tabletBranchId = tablet?.id ?? null;
  return { view: pickBranchView(raw, viewer, branches, tabletBranchId), branches, tabletBranchId };
}

export type AddToResult = { ok: true; branch: Branch } | { ok: false; error: string };

type WriteTexts = { otherTablet: string; all: string };

const DRAWER_TEXTS: WriteTexts = {
  otherTablet: "This tablet is another branch's. Add cash and expenses on a tablet of your branch.",
  all: "Pick one branch (not All branches) to add cash, expenses or Starting Cash.",
};

const STOCK_TEXTS: WriteTexts = {
  otherTablet: "This tablet is another branch's. Record stock on a tablet of your branch.",
  all: "Pick one branch (not All branches) to record stock or set Low at.",
};

/**
 * The branch a change goes to (Cash Drawer entries, Inventory stock). The
 * tablet must have a branch (cookie renewed). Supervisors and attendants:
 * only the tablet's branch (the page sends the branch it shows; a
 * supervisor on another branch's tablet sees their home branch and can't
 * change it there). Super Admins: the branch the page shows, if it is in
 * the list and not hidden.
 */
async function writableBranchFor(rawId: unknown, viewer: BranchViewer, texts: WriteTexts): Promise<AddToResult> {
  const tablet = await branchForAction();
  if (!tablet) return { ok: false, error: NO_BRANCH_ERROR };
  if (viewer.role !== "admin") {
    if (viewer.role === "supervisor" && viewer.homeBranchId !== null && viewer.homeBranchId !== tablet.id) {
      return { ok: false, error: texts.otherTablet };
    }
    return rawId === tablet.id ? { ok: true, branch: tablet } : { ok: false, error: "This tablet's branch has changed. Reload the page and try again." };
  }
  if (rawId === "all") return { ok: false, error: texts.all };
  const branch = branchFromId(await readBranches(), rawId);
  return branch ? { ok: true, branch } : { ok: false, error: "That branch is hidden or gone. Pick another branch and try again." };
}

/** Cash Drawer: where a new entry or Starting Cash change goes */
export const drawerBranchFor = (rawId: unknown, viewer: BranchViewer) => writableBranchFor(rawId, viewer, DRAWER_TEXTS);

/** Inventory: where a restock, used / waste, stock count or Low at goes */
export const stockBranchFor = (rawId: unknown, viewer: BranchViewer) => writableBranchFor(rawId, viewer, STOCK_TEXTS);
