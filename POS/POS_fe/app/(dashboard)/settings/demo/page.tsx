// /settings/demo (server): "Reset demo data", with its type of shop. Demo site only (DEMO_MODE=1);
// anywhere else this page doesn't exist. Super Admin only (the layout
// checks; this checks too). Seed and reset: lib/data/demo.ts.
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { readDemoShop } from "@/lib/data/demo-shop";
import { isDemoEnv } from "@/lib/demo";
import { DEMO_SHOP_TYPES, DEMO_SHOPS } from "@/lib/demo-shops";
import ResetDemo from "../_components/ResetDemo";

export const metadata = { title: "Demo" };

export default async function DemoSettingsPage() {
  await requireAdmin();
  if (!isDemoEnv(process.env)) notFound();
  const shops = DEMO_SHOP_TYPES.map((type) => {
    const { label, hint } = DEMO_SHOPS[type];
    return { type, label, hint };
  });
  return <ResetDemo now={await readDemoShop()} shops={shops} />;
}
