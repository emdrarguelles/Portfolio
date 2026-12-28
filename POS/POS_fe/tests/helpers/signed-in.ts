// Stand-ins for signing in, so a test can call the real Server Actions
// without a browser. Import this file BEFORE importing the action.
//
//   globalThis.ME = { id, name, role }   who is signed in; null = nobody
//   the approver's PIN is "ok"; anything else is a wrong PIN
//
// Only the sign-in, the PIN check and Next.js's own parts are stand-ins:
// the actions, their rules and the stores are the real ones. So these tests
// don't prove that the sign-in itself refuses the wrong person.
import { vi } from "vitest";
import type { Role, StaffRef } from "@/lib/staff-rules";

declare global {
  var ME: (StaffRef & { role: Role }) | null;
}

vi.doMock("next/cache", () => ({ revalidatePath: () => {} }));
vi.doMock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Map() }));
vi.doMock("next/navigation", () => ({
  redirect: () => {
    throw new Error("redirect");
  },
}));
vi.doMock("@/lib/auth", () => ({
  SIGNED_OUT_ERROR: "signed out",
  NOT_TICKED_ERROR: "not ticked",
  ADMIN_ONLY_ERROR: "admins only",
  staffForAction: async () => globalThis.ME,
  staffWithPermission: async () => globalThis.ME,
}));
vi.doMock("@/lib/approvals", () => ({
  approveByManager: async (id: string, pin: string) =>
    pin === "ok" ? { ok: true, approvedBy: { id, name: "Boss" } } : { ok: false, error: "Wrong PIN." },
}));
