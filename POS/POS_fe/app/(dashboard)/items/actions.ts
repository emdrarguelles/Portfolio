"use server";
// Server Actions for Items (managers only: each checks the signed-in
// person first). A change shows on the Register's next load, so both
// pages refresh.
//
// (A "use server" file may only export async functions; types are fine.)
import { revalidatePath } from "next/cache";
import { MANAGERS_ONLY_ERROR, staffForAction } from "@/lib/auth";
import { saveItem, saveSteps, setItemHidden } from "@/lib/data/items";

export type ItemActionResult = { ok: true; message: string } | { ok: false; error: string };

function refresh() {
  revalidatePath("/items");
  revalidatePath("/register");
}

/** `itemId` null = add a new item */
export async function saveItemAction(itemId: unknown, raw: unknown): Promise<ItemActionResult> {
  const manager = await staffForAction("manager");
  if (!manager) return { ok: false, error: MANAGERS_ONLY_ERROR };
  const result = await saveItem(itemId, raw, { id: manager.id, name: manager.name });
  if (result.ok) refresh();
  return result;
}

export async function setItemHiddenAction(itemId: unknown, hidden: unknown): Promise<ItemActionResult> {
  const manager = await staffForAction("manager");
  if (!manager) return { ok: false, error: MANAGERS_ONLY_ERROR };
  const result = await setItemHidden(itemId, hidden, { id: manager.id, name: manager.name });
  if (result.ok) refresh();
  return result;
}

/** The whole Register steps list, in order */
export async function saveStepsAction(raw: unknown): Promise<ItemActionResult> {
  const manager = await staffForAction("manager");
  if (!manager) return { ok: false, error: MANAGERS_ONLY_ERROR };
  const result = await saveSteps(raw, { id: manager.id, name: manager.name });
  if (result.ok) refresh();
  return result;
}
