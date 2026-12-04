"use server";
// Server Actions for Settings → Password & PIN Codes. Managers only: each
// action checks that whoever sent it is a signed-in manager.
//
// (A "use server" file may only export async functions; types are fine.)
import { revalidatePath } from "next/cache";
import { MANAGERS_ONLY_ERROR, staffForAction } from "@/lib/auth";
import { deleteSessionsFor } from "@/lib/data/sessions";
import { addStaff, resetPin, updateStaff } from "@/lib/data/staff";
import { isRole } from "@/lib/staff-rules";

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
  pin: unknown,
  confirm: unknown,
): Promise<SettingsResult> {
  if (!(await staffForAction("manager"))) return { ok: false, error: MANAGERS_ONLY_ERROR };
  if (!isRole(role)) return { ok: false, error: "Pick a role." };
  if (asPin(pin) !== asPin(confirm)) return { ok: false, error: "The two PINs don't match." };
  const result = await addStaff(name, username, role, asPin(pin), new Date().toISOString());
  return result.ok ? done(`${result.staff.name} was added.`) : result;
}

export async function updateStaffAction(
  id: unknown,
  changes: { name?: unknown; username?: unknown; role?: unknown; active?: unknown },
): Promise<SettingsResult> {
  const actor = await staffForAction("manager");
  if (!actor) return { ok: false, error: MANAGERS_ONLY_ERROR };
  if (typeof id !== "string") return { ok: false, error: "That staff member was not found." };
  if (changes.role !== undefined && !isRole(changes.role)) return { ok: false, error: "Pick a role." };
  if (changes.active !== undefined && typeof changes.active !== "boolean") {
    return { ok: false, error: "That change could not be read." };
  }

  const result = await updateStaff(
    id,
    {
      name: changes.name,
      username: changes.username,
      role: changes.role as "manager" | "cashier" | undefined,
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
  if (!(await staffForAction("manager"))) return { ok: false, error: MANAGERS_ONLY_ERROR };
  if (typeof id !== "string") return { ok: false, error: "That staff member was not found." };
  if (asPin(pin) !== asPin(confirm)) return { ok: false, error: "The two PINs don't match." };
  const result = await resetPin(id, asPin(pin));
  return result.ok ? done(`${result.staff.name}'s PIN was changed.`) : result;
}
