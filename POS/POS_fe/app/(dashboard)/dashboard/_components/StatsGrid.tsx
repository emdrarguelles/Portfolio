// StatsGrid (server, async): awaits the summary for the chosen range and
// shows the stat cards (Low Stock links to Inventory). page.tsx wraps it in <Suspense>, so the
// skeleton shows while it waits.
//
// The numbers come from lib/data/dashboard.ts. The icon and colour of each
// card stay here, because they are about how a stat looks, not the data.
import {
  BadgePercent,
  ChartColumn,
  Globe,
  List,
  Package,
  PackageX,
  ReceiptText,
  ShoppingBag,
  TrendingUp,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import StatCard, { type StatTone } from "@/components/ui/StatCard";
import type { BranchView } from "@/lib/branch-view";
import { getDashboardSummary } from "@/lib/data/dashboard";
import { formatStat } from "@/lib/format";
import type { StatId } from "@/lib/types";
import styles from "./dashboard.module.css";

// Colour tells the kind of number at a glance:
// royal = money coming in, sky = money taken off, navy = a count.
const LOOK: Record<StatId, { icon: LucideIcon; tone: StatTone }> = {
  netSales: { icon: ChartColumn, tone: "royal" },
  discounts: { icon: BadgePercent, tone: "sky" },
  transactions: { icon: ReceiptText, tone: "navy" },
  costOfGoods: { icon: Package, tone: "sky" },
  items: { icon: List, tone: "navy" },
  profit: { icon: TrendingUp, tone: "royal" },
  refunds: { icon: Undo2, tone: "sky" },
  lowStock: { icon: PackageX, tone: "sky" },
  onlineOrdersTotal: { icon: Globe, tone: "royal" },
  onlineOrdersCount: { icon: ShoppingBag, tone: "navy" },
};

export default async function StatsGrid({ from, to, branch }: { from: string; to: string; branch: BranchView }) {
  const { stats } = await getDashboardSummary(from, to, branch);

  return (
    <section className={styles.statsGrid} aria-label="Sales summary">
      {stats.map((stat) => (
        <StatCard
          key={stat.id}
          label={stat.label}
          value={formatStat(stat.value, stat.format)}
          icon={LOOK[stat.id].icon}
          tone={LOOK[stat.id].tone}
          note={stat.note}
          href={stat.href}
        />
      ))}
    </section>
  );
}
