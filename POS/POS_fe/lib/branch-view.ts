// Which branch a page shows (shared rules, no file access): the Cash
// Drawer, Dashboard and Transactions show one branch, or "all" (managers
// only). The choice is in the page address as ?branch=<id>|all.
// - Laundry Attendants: always this tablet's branch (null = none: the page
//   shows the "no branch yet" notice instead of figures).
// - Branch Supervisors: always their home branch, on any tablet (no home
//   branch yet: this tablet's branch, like an attendant).
// - Super Admins: ?branch if it names a branch (hidden ones too, for their
//   old records) or "all"; otherwise this tablet's branch; with none, "all".
// Records saved before branches existed all carry a branchId (1 then).
import type { Branch } from "./branches";
import type { StaffMember } from "./staff-rules";

export type BranchViewer = Pick<StaffMember, "role" | "homeBranchId">;

/** Only Super Admins get the Branch picker and All branches */
export const picksBranch = (viewer: Pick<StaffMember, "role">) => viewer.role === "admin";

export type BranchView = number | "all";

/** Records saved without a branch (Starting Cash before 2026-12-04) belong to the first branch */
export const OLDEST_BRANCH_ID = 1;

export const ALL_BRANCHES_LABEL = "All branches";

export function pickBranchView(
  raw: unknown,
  viewer: BranchViewer,
  branches: readonly Branch[],
  tabletBranchId: number | null,
): BranchView | null {
  if (viewer.role === "supervisor") return viewer.homeBranchId ?? tabletBranchId;
  if (viewer.role !== "admin") return tabletBranchId;
  const text = Array.isArray(raw) ? raw[0] : raw;
  if (text === "all") return "all";
  if (typeof text === "string" && /^\d+$/.test(text)) {
    const id = Number(text);
    if (branches.some((b) => b.id === id)) return id;
  }
  return tabletBranchId ?? "all";
}

/**
 * Reports (P&L, Expenses; 2026-12-13, decision 0046): a Super Admin opens
 * them on All branches; a branch is picked from the Branch picker (which
 * always writes ?branch=). Everyone else: unchanged (their own branch).
 * Returns what to give pickBranchView / readBranchView.
 */
export function reportsBranchParam(raw: unknown, viewer: Pick<StaffMember, "role">): unknown {
  const text = Array.isArray(raw) ? raw[0] : raw;
  return picksBranch(viewer) && (text === undefined || text === "") ? "all" : raw;
}

/** Keeps the records of the shown branch (all of them for "all") */
export const inBranchView =
  (view: BranchView) =>
  (record: { branchId?: number }): boolean =>
    view === "all" || (record.branchId ?? OLDEST_BRANCH_ID) === view;

/** "RLC Tower 1", "Old Branch (hidden)", "All branches" */
export function branchViewLabel(view: BranchView, branches: readonly Branch[]): string {
  if (view === "all") return ALL_BRANCHES_LABEL;
  const b = branches.find((x) => x.id === view);
  return b ? `${b.name}${b.hidden ? " (hidden)" : ""}` : `Branch ${view}`;
}

/** The picker's choices: this tablet's branch first, the other shown ones, hidden ones, then All branches */
export function branchViewOptions(
  branches: readonly Branch[],
  tabletBranchId: number | null,
): { value: string; label: string }[] {
  const tablet = branches.find((b) => b.id === tabletBranchId);
  const rest = branches.filter((b) => b.id !== tabletBranchId);
  const ordered = [...(tablet ? [tablet] : []), ...rest.filter((b) => !b.hidden), ...rest.filter((b) => b.hidden)];
  return [
    ...ordered.map((b) => ({
      value: String(b.id),
      label: `${b.name}${b.id === tabletBranchId ? " (this tablet)" : ""}${b.hidden ? " (hidden)" : ""}`,
    })),
    { value: "all", label: ALL_BRANCHES_LABEL },
  ];
}

/** The ids "all" adds up: every branch in the list plus any id found in the records */
export function branchIdsFor(
  view: BranchView,
  branches: readonly Branch[],
  records: readonly { branchId?: number }[],
): number[] {
  if (view !== "all") return [view];
  const ids = new Set(branches.map((b) => b.id));
  for (const r of records) ids.add(r.branchId ?? OLDEST_BRANCH_ID);
  return [...ids].sort((a, b) => a - b);
}
