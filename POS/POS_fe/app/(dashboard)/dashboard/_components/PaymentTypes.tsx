// PaymentTypes (server): totals per payment method for the chosen range.
// They add up to the Total Net Sales card, because both come from the same
// summary (refunded sales are left out of both). One row per payment
// method in Settings → Sales & Inventory (on or off), with its name now.
import type { BranchView } from "@/lib/branch-view";
import { getDashboardSummary } from "@/lib/data/dashboard";
import { formatRangeLabel } from "@/lib/date";
import { formatPeso } from "@/lib/format";
import { methodIcon } from "@/components/payments/method-icon";
import styles from "./dashboard.module.css";

export default async function PaymentTypes({ from, to, branch }: { from: string; to: string; branch: BranchView }) {
  const { payments } = await getDashboardSummary(from, to, branch);

  return (
    <section className={styles.panel} aria-labelledby="payment-types-title">
      <h2 id="payment-types-title" className={styles.panelTitle}>
        Payment Types
      </h2>
      <p className={styles.panelSubtitle}>{formatRangeLabel(from, to)}</p>
      <ul className={styles.paymentList}>
        {payments.map(({ method, name, amount }) => {
          const Icon = methodIcon(method);
          return (
            <li key={method} className={styles.paymentRow}>
              <span className={styles.paymentIcon}>
                <Icon size={18} aria-hidden="true" />
              </span>
              <span className={styles.paymentMethod}>{name}</span>
              <span className={styles.paymentAmount}>{formatPeso(amount)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
