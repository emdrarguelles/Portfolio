// /settings/demo (server): "Reset demo data". Demo site only (DEMO_MODE=1);
// anywhere else this page doesn't exist. Super Admin only (the layout
// checks; this checks too). Seed and reset: lib/data/demo.ts.
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { isDemoEnv } from "@/lib/demo";
import ResetDemo from "../_components/ResetDemo";

export const metadata = { title: "Demo" };

export default async function DemoSettingsPage() {
  await requireAdmin();
  if (!isDemoEnv(process.env)) notFound();
  return <ResetDemo />;
}
