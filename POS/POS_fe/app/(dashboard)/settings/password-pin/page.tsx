// /settings/password-pin (server): staff, roles, home branches and PINs. Super Admin only.
import { requireAdmin } from "@/lib/auth";
import { readBranches } from "@/lib/data/branches";
import { listStaffAccounts } from "@/lib/data/staff";
import StaffPins from "../_components/StaffPins";

export const metadata = { title: "Password & PIN Codes" };

export default async function PasswordPinPage() {
  const me = await requireAdmin();
  const [staff, branches] = await Promise.all([listStaffAccounts(), readBranches()]);
  return (
    <StaffPins
      staff={staff}
      currentId={me.id}
      branches={branches.map(({ id, name, hidden }) => ({ id, name, hidden }))}
    />
  );
}
