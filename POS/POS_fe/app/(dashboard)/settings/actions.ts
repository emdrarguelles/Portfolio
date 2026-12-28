"use server";
// Server Actions for Settings (Password & PIN Codes, Users, Business
// Details, Receipts, Branches, Payment Methods, and Reset demo data on the
// demo site).
// Super Admin only: each action checks that whoever sent it is a signed-in
// Super Admin.
//
// (A "use server" file may only export async functions; types are fine.)
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ADMIN_ONLY_ERROR, staffForAction } from "@/lib/auth";
import { pickHomeBranch } from "@/lib/branches";
import { readBranches, saveBranches, setTabletBranch } from "@/lib/data/branches";
import { saveGrants } from "@/lib/data/permissions";
import { saveBusinessDetails } from "@/lib/data/company";
import { saveReceiptSettings } from "@/lib/data/receipt-settings";
import { savePaymentMethods } from "@/lib/data/payment-methods";
import { deleteSessionsFor } from "@/lib/data/sessions";
import { isDemo, resetDemo } from "@/lib/data/demo";
import { readShopWords } from "@/lib/data/demo-shop";
import { demoResetProblem, type DemoShopType } from "@/lib/demo-shops";
import type { DemoStartWith } from "@/lib/demo";
import { addStaff, getStaff, resetPin, updateStaff } from "@/lib/data/staff";
import { isRole, type Role } from "@/lib/staff-rules";

export type SettingsResult = { ok: true; message: string } | { ok: false; error: string };

const done = (message: string): SettingsResult => {
  revalidatePath("/settings/password-pin");
  return { ok: true, message };
};

const asPin = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export async function addStaffAction(
  name: unknown,
  username: unknown,
  role: unknown,
  homeBranchId: unknown,
  pin: unknown,
  confirm: unknown,
): Promise<SettingsResult> {
  if (!(await staffForAction("admin"))) return { ok: false, error: ADMIN_ONLY_ERROR };
  if (!isRole(role)) return { ok: false, error: "Pick a role." };
  const home = pickHomeBranch(
    role === "admin",
    homeBranchId,
    await readBranches(),
    null,
    (await readShopWords()).roleLabel.attendant,
  );
  if (!home.ok) return home;
  if (asPin(pin) !== asPin(confirm)) return { ok: false, error: "The two PINs don't match." };
  const result = await addStaff(name, username, role, home.id, asPin(pin), new Date().toISOString());
  return result.ok ? done(`${result.staff.name} was added.`) : result;
}

export async function updateStaffAction(
  id: unknown,
  changes: { name?: unknown; username?: unknown; role?: unknown; homeBranchId?: unknown; active?: unknown },
): Promise<SettingsResult> {
  const actor = await staffForAction("admin");
  if (!actor) return { ok: false, error: ADMIN_ONLY_ERROR };
  if (typeof id !== "string") return { ok: false, error: "That staff member was not found." };
  if (changes.role !== undefined && !isRole(changes.role)) return { ok: false, error: "Pick a role." };
  if (changes.active !== undefined && typeof changes.active !== "boolean") {
    return { ok: false, error: "That change could not be read." };
  }
  // Role and home branch are saved together (the edit form sends both)
  let homeBranchId: number | null | undefined;
  if (changes.role !== undefined) {
    const current = await getStaff(id);
    if (!current) return { ok: false, error: "That staff member was not found." };
    const home = pickHomeBranch(
      changes.role === "admin",
      changes.homeBranchId,
      await readBranches(),
      current.homeBranchId,
      (await readShopWords()).roleLabel.attendant,
    );
    if (!home.ok) return home;
    homeBranchId = home.id;
  }

  const result = await updateStaff(
    id,
    {
      name: changes.name,
      username: changes.username,
      role: changes.role as Role | undefined,
      homeBranchId,
      active: changes.active as boolean | undefined,
    },
    actor.id,
  );
  if (!result.ok) return result;

  // Deactivated = signed out on every tablet straight away
  if (changes.active === false) await deleteSessionsFor(id);
  return done(
    changes.active === false
      ? `${result.staff.name} was deactivated and signed out.`
      : changes.active === true
        ? `${result.staff.name} was reactivated.`
        : `${result.staff.name} was updated.`,
  );
}

export async function resetPinAction(id: unknown, pin: unknown, confirm: unknown): Promise<SettingsResult> {
  if (!(await staffForAction("admin"))) return { ok: false, error: ADMIN_ONLY_ERROR };
  if (typeof id !== "string") return { ok: false, error: "That staff member was not found." };
  if (asPin(pin) !== asPin(confirm)) return { ok: false, error: "The two PINs don't match." };
  const result = await resetPin(id, asPin(pin));
  return result.ok ? done(`${result.staff.name}'s PIN was changed.`) : result;
}

/** Business Details form; payslips and Documents print the saved details. */
export async function saveBusinessDetailsAction(raw: unknown): Promise<SettingsResult> {
  const manager = await staffForAction("admin");
  if (!manager) return { ok: false, error: ADMIN_ONLY_ERROR };
  const result = await saveBusinessDetails(raw, { id: manager.id, name: manager.name });
  if (result.ok) {
    revalidatePath("/settings/business-details");
    revalidatePath("/payroll");
    revalidatePath("/documents");
  }
  return result;
}

/** Receipts form; receipts and claim slips print the saved details. */
export async function saveReceiptSettingsAction(raw: unknown): Promise<SettingsResult> {
  const manager = await staffForAction("admin");
  if (!manager) return { ok: false, error: ADMIN_ONLY_ERROR };
  const result = await saveReceiptSettings(raw, { id: manager.id, name: manager.name });
  if (result.ok) {
    revalidatePath("/settings/receipts");
    revalidatePath("/register");
    revalidatePath("/transactions");
  }
  return result;
}

/** Branches list; every page that shows a branch name or a slip re-reads it. */
export async function saveBranchesAction(raw: unknown): Promise<SettingsResult> {
  const manager = await staffForAction("admin");
  if (!manager) return { ok: false, error: ADMIN_ONLY_ERROR };
  const result = await saveBranches(raw, { id: manager.id, name: manager.name });
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

/** Payment Methods (Settings → Sales & Inventory); the Register, Transactions, Cash Drawer and Dashboard re-read it. */
export async function savePaymentMethodsAction(raw: unknown): Promise<SettingsResult> {
  const manager = await staffForAction("admin");
  if (!manager) return { ok: false, error: ADMIN_ONLY_ERROR };
  const result = await savePaymentMethods(raw, { id: manager.id, name: manager.name });
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

/** This tablet's branch (a cookie on this tablet only). */
export async function setTabletBranchAction(branchId: unknown): Promise<SettingsResult> {
  if (!(await staffForAction("admin"))) return { ok: false, error: ADMIN_ONLY_ERROR };
  const branch = await setTabletBranch(branchId);
  if (!branch) return { ok: false, error: "Pick a branch from the list." };
  revalidatePath("/", "layout");
  return { ok: true, message: `This tablet is now ${branch.name}.` };
}

/** Settings → Access Level: what Branch Supervisor and Laundry Attendant may do */
export async function saveGrantsAction(grants: unknown): Promise<SettingsResult> {
  const admin = await staffForAction("admin");
  if (!admin) return { ok: false, error: ADMIN_ONLY_ERROR };
  const result = await saveGrants(grants, { id: admin.id, name: admin.name });
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

/**
 * Demo site only (DEMO_MODE=1): deletes everything and puts the starting
 * demo data back for the type of shop picked, with or without the test data (lib/data/demo.ts). Everyone is signed out, so it ends on
 * the sign-in page. Returns only when something went wrong.
 */
export async function resetDemoAction(shop: unknown, startWith: unknown): Promise<SettingsResult> {
  if (!(await staffForAction("admin"))) return { ok: false, error: ADMIN_ONLY_ERROR };
  if (!isDemo()) return { ok: false, error: "This is not the demo site." };
  const problem = demoResetProblem(shop, startWith);
  if (problem) return { ok: false, error: problem };
  const result = await resetDemo(shop as DemoShopType, startWith as DemoStartWith);
  if (!result.ok) return result;
  revalidatePath("/", "layout");
  redirect("/login");
}
