// /settings (server): no page of its own; opens the first section that
// works. (Change this to /settings/business-details once that's built.)
import { redirect } from "next/navigation";

export default function SettingsPage() {
  redirect("/settings/password-pin");
}
