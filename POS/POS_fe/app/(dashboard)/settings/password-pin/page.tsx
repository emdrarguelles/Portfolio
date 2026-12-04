// /settings/password-pin (server): staff, roles and PINs. Managers only.
import { requireManager } from "@/lib/auth";
import { listStaffAccounts } from "@/lib/data/staff";
import StaffPins from "../_components/StaffPins";

export const metadata = { title: "Password & PIN Codes" };

export default async function PasswordPinPage() {
  const me = await requireManager();
  const staff = await listStaffAccounts();
  return <StaffPins staff={staff} currentId={me.id} />;
}
