// PaymentTypes (server): totals per payment method for the chosen range.
// They add up to the Total Net Sales card, because both come from the same
// summary (refunded sales are left out of both).
import { Banknote, CreditCard, Smartphone, type LucideIcon } from "lucide-react";
import type { BranchView } from "@/lib/branch-view";
import { getDashboardSummary } from "@/lib/data/dashboard";
import { formatRangeLabel } from "@/lib/date";
import { formatPeso } from "@/lib/format";
import type { PaymentMethod } from "@/lib/types";
import styles from "./dashboard.module.css";

const ICONS: Record<PaymentMethod, LucideIcon> = {
  Cash: Banknote,
  GCash: Smartphone,
  Maya: Smartphone,
  Card: CreditCard,
};

export default async function PaymentTypes({ from, to, branch }: { from: string; to: string; branch: BranchView }) {
  const { payments } = await getDashboardSummary(from, to, branch);

  return (
    <section className={styles.panel} aria-labelledby="payment-types-title">
      <h2 id="payment-types-title" className={styles.panelTitle}>
        Payment Types
      </h2>
      <p className={styles.panelSubtitle}>{formatRangeLabel(from, to)}</p>
      <ul className={styles.paymentList}>
        {payments.map(({ method, amount }) => {
          const Icon = ICONS[method];
          return (
            <li key={method} className={styles.paymentRow}>
              <span className={styles.paymentIcon}>
                <Icon size={18} aria-hidden="true" />
              </span>
              <span className={styles.paymentMethod}>{method}</span>
              <span className={styles.paymentAmount}>{formatPeso(amount)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
