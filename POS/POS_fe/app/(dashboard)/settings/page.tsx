// /settings (server): no page of its own; opens Business Details (first in
// the side nav).
import { redirect } from "next/navigation";

export default function SettingsPage() {
  redirect("/settings/business-details");
}
