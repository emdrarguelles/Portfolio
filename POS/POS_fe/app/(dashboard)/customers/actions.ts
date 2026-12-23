"use server";
// Server Actions for the Customers page. Managers only: each action checks
// the signed-in person first (the page checks too, but an action can be
// called directly).
//
// (A "use server" file may only export async functions; types are fine.)
import { revalidatePath } from "next/cache";
import { ADMIN_ONLY_ERROR, NOT_TICKED_ERROR, SIGNED_OUT_ERROR, getCurrentStaff, staffWithPermission } from "@/lib/auth";
import type { CustomerChange } from "@/lib/customers";
import { importCustomers, saveCustomerChanges, setCustomerArchived, setCustomerPrior } from "@/lib/data/customers";

export type SaveCustomersActionResult =
  { ok: true; message: string } | { ok: false; error: string; rowErrors?: Record<string, string> };

const MAX_ROWS_PER_SAVE = 500;

/** Save Changes: every changed or new row at once, all or nothing. */
export async function saveCustomersAction(changes: unknown): Promise<SaveCustomersActionResult> {
  const me = await staffWithPermission("customers");
  if (!me) return { ok: false, error: NOT_TICKED_ERROR };
  if (!Array.isArray(changes)) return { ok: false, error: "The changes could not be read. Please try again." };
  if (changes.length === 0) return { ok: false, error: "There are no changes to save." };
  if (changes.length > MAX_ROWS_PER_SAVE) {
    return { ok: false, error: `Save at most ${MAX_ROWS_PER_SAVE} rows at a time.` };
  }

  // Only the shape is taken from the browser; every value is checked again
  const rows: CustomerChange[] = changes.map((raw, i) => {
    const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
    const f = (typeof r.fields === "object" && r.fields !== null ? r.fields : {}) as Record<string, unknown>;
    return {
      key: typeof r.key === "string" ? r.key : `row-${i}`,
      id: typeof r.id === "string" ? r.id : null,
      fields: { name: f.name, phone: f.phone, location: f.location, email: f.email, notes: f.notes },
    };
  });

  const result = await saveCustomerChanges(rows, { id: me.id, name: me.name });
  if (!result.ok) {
    const count = Object.keys(result.errors).length;
    return {
      ok: false,
      error: `Nothing was saved: ${count} row${count === 1 ? " has a problem" : "s have problems"}. Fix the rows marked in red, then save again.`,
      rowErrors: result.errors,
    };
  }
  revalidatePath("/customers");
  return { ok: true, message: `Saved ${result.saved} customer${result.saved === 1 ? "" : "s"}.` };
}

/** Archive (true) or restore (false) one customer, straight away. */
export async function archiveCustomerAction(id: unknown, archive: unknown): Promise<SaveCustomersActionResult> {
  const me = await staffWithPermission("customers");
  if (!me) return { ok: false, error: NOT_TICKED_ERROR };
  if (typeof archive !== "boolean") return { ok: false, error: "That change could not be read." };
  const result = await setCustomerArchived(id, archive, { id: me.id, name: me.name });
  if (!result.ok) return result;
  revalidatePath("/customers");
  return {
    ok: true,
    message: archive
      ? `${result.customer.name} was archived. Their past sales still count.`
      : `${result.customer.name} was restored.`,
  };
}

/**
 * Edit (above Archive): set a customer's "Before this POS" orders and amount
 * spent, straight away. Orders / Total spent = these + this POS's sales.
 */
export async function setPriorTotalsAction(
  id: unknown,
  orders: unknown,
  spent: unknown,
): Promise<SaveCustomersActionResult> {
  const me = await staffWithPermission("customers");
  if (!me) return { ok: false, error: NOT_TICKED_ERROR };
  const result = await setCustomerPrior(id, orders, spent, { id: me.id, name: me.name });
  if (!result.ok) return result;
  revalidatePath("/customers");
  return { ok: true, message: `${result.customer.name}'s earlier orders and amount spent were saved.` };
}

/** Customers → Upload file (decision 0047): Super Admin only; the rows ticked in the preview */
export async function importCustomersAction(fileName: unknown, rows: unknown): Promise<SaveCustomersActionResult> {
  const me = await getCurrentStaff();
  if (!me) return { ok: false, error: SIGNED_OUT_ERROR };
  if (me.role !== "admin") return { ok: false, error: ADMIN_ONLY_ERROR };
  const r = await importCustomers(fileName, rows, { id: me.id, name: me.name });
  if (!r.ok) return r;
  revalidatePath("/customers");
  const parts = [r.added && `${r.added} added`, r.updated && `${r.updated} updated`].filter(Boolean).join(", ");
  return { ok: true, message: `Upload saved: ${parts}.` };
}
