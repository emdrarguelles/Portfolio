// /inventory/tips (server). Stub; the title and tabs come from inventory/layout.tsx.
import { requirePermission } from "@/lib/auth";

export default async function TipsPage() {
  await requirePermission("inventory");
  return <div className="stub">Tips</div>;
}
