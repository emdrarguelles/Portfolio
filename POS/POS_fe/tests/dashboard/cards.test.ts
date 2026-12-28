// Dashboard: which number cards show, in which order.
import { ok } from "@/tests/helpers/story";
import { summarizeDashboard } from "@/lib/dashboard";

const ids = (s: ReturnType<typeof summarizeDashboard>) => s.stats.map((x) => x.id as string);
const none = summarizeDashboard([]);
ok(
  "no online-order cards",
  !ids(none).some((id) => id.startsWith("online")) && !none.stats.some((x) => /online/i.test(x.label)),
);
ok("other cards in order", ids(none).join() === "netSales,discounts,transactions,costOfGoods,items,profit,refunds");
const withStock = summarizeDashboard([], { costOfGoods: 0, lowStock: 2, lowStockHref: "/inventory" } as never);
ok("Low Stock is the last card when stock is known", ids(withStock).at(-1) === "lowStock");
