// SlipLines: the order lines on a slip, like the shop's printed slips:
//   Wash @120x2                240.00
//   - Per Load, Ana
// Long names wrap; the amount stays at the right of the line's last row.
// No hooks, so it works anywhere. Text formats: lib/slip.ts.
import type { SaleLine } from "@/lib/cart";
import { slipLineDetail, slipLineHead, slipMoney } from "@/lib/slip";
import styles from "./receipt.module.css";

export default function SlipLines({ lines }: { lines: SaleLine[] }) {
  return (
    <ul className={styles.lines}>
      {lines.map((line, i) => (
        <li key={i} className={styles.line}>
          <span className={styles.lineHead}>{slipLineHead(line)}</span>
          <span className={styles.amount}>{slipMoney(line.total)}</span>
          <span className={styles.lineDetail}>{slipLineDetail(line)}</span>
        </li>
      ))}
    </ul>
  );
}
