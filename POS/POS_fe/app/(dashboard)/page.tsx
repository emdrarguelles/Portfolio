// "/" has no page of its own: it sends each person to their home
// (managers → Dashboard, cashiers → Staff; signed out → the sign-in page).
import { redirect } from "next/navigation";
import { HOME_FOR, requireStaff } from "@/lib/auth";

export default async function HomePage() {
  const me = await requireStaff();
  redirect(HOME_FOR[me.role]);
}
