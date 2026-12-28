// PlStatement (server): the Profit & Loss statement on Reports. Sales down
// to Gross profit, Expenses (Cash Drawer, by name), Salaries (closed
// cut-offs paid in the dates), Net profit; then the deposits left out of
// Expenses ("Moved to the bank"). Other expenses (typed on Reports) after
// the Cash Drawer ones, grouped by section with a subtotal each (decision
// 0043); Total expenses = both. Amounts taken away show with a minus; a
// loss shows in red. Numbers: lib/pl.ts.
import { Fragment } from "react";
import { formatLongDay } from "@/lib/date";
import { formatPeso } from "@/lib/format";
import type { PlLine, ProfitAndLoss } from "@/lib/pl";
import styles from "./reports.module.css";

/** −₱1,234.00 for a minus (a real minus sign, easy to see) */
const money = (n: number) => (n < 0 ? `−${formatPeso(-n)}` : formatPeso(n));

function Row({
  label,
  amount,
  note,
  minus,
  strong,
  tone,
}: {
  label: string;
  amount: number;
  note?: string;
  /** Taken away: shown as −₱… */
  minus?: boolean;
  strong?: boolean;
  tone?: "loss";
}) {
  const shown = minus ? -amount : amount;
  return (
    <tr className={strong ? styles.strong : undefined}>
      <th scope="row">
        {label}
        {note && <span className={styles.note}>{note}</span>}
      </th>
      <td className={tone === "loss" ? styles.loss : undefined}>{money(shown)}</td>
    </tr>
  );
}

function Lines({ lines, empty, minus }: { lines: PlLine[]; empty: string; minus?: boolean }) {
  if (lines.length === 0) {
    return (
      <tr className={styles.empty}>
        <td colSpan={2}>{empty}</td>
      </tr>
    );
  }
  return (
    <>
      {lines.map((l) => (
        <Row key={l.label} label={l.label} amount={l.amount} note={l.note} minus={minus} />
      ))}
    </>
  );
}

export default function PlStatement({
  pl,
  from,
  to,
  branchLabel,
}: {
  pl: ProfitAndLoss;
  from: string;
  to: string;
  branchLabel: string;
}) {
  const days = from === to ? formatLongDay(from) : `${formatLongDay(from)} to ${formatLongDay(to)}`;
  return (
    <section className={styles.card} aria-labelledby="pl-title">
      <header className={styles.head}>
        <h2 id="pl-title" className={styles.title}>
          Profit &amp; Loss
        </h2>
        <p className={styles.sub}>
          {days} · {branchLabel}
        </p>
      </header>

      <table className={styles.statement}>
        <tbody>
          <tr className={styles.section}>
            <th colSpan={2} scope="colgroup">
              Sales
            </th>
          </tr>
          <Row label="Gross sales" amount={pl.grossSales} note="Before discounts" />
          <Row label="Discounts" amount={pl.discounts} minus />
          <Row label="Net sales" amount={pl.netSales} strong />
          <Row
            label="Cost of Goods Used"
            amount={pl.costOfGoods}
            minus
            note="Products sold with add-ons, at their cost when sold"
          />
          <Row label="Gross profit" amount={pl.grossProfit} strong tone={pl.grossProfit < 0 ? "loss" : undefined} />
          {pl.refunded.count > 0 && (
            <tr className={styles.empty}>
              <td colSpan={2}>
                {pl.refunded.count} refunded sale{pl.refunded.count === 1 ? "" : "s"} ({formatPeso(pl.refunded.amount)})
                not counted.
              </td>
            </tr>
          )}

          <tr className={styles.section}>
            <th colSpan={2} scope="colgroup">
              Expenses (Cash Drawer)
            </th>
          </tr>
          <Lines lines={pl.expenses} empty="No expenses in Cash Drawer for these dates." minus />
          <Row label="Cash Drawer expenses" amount={pl.cashDrawerTotal} minus />

          <tr className={styles.section}>
            <th colSpan={2} scope="colgroup">
              Other expenses (typed on Reports)
            </th>
          </tr>
          {pl.otherBySection.length === 0 ? (
            <Lines lines={[]} empty="No other expenses for these dates." />
          ) : (
            pl.otherBySection.map((g) => (
              <Fragment key={g.id}>
                <tr className={styles.subSection}>
                  <th colSpan={2} scope="colgroup">
                    {g.name}
                  </th>
                </tr>
                <Lines lines={g.lines} empty="" minus />
                <tr className={styles.subTotal}>
                  <th scope="row">{g.name} subtotal</th>
                  <td>{money(-g.total)}</td>
                </tr>
              </Fragment>
            ))
          )}
          <Row label="Other expenses" amount={pl.otherTotal} minus />
          {pl.wholeLeftOut.count > 0 && (
            <tr className={styles.empty}>
              <td colSpan={2}>
                {pl.wholeLeftOut.count} Whole business expense{pl.wholeLeftOut.count === 1 ? "" : "s"} (
                {formatPeso(pl.wholeLeftOut.amount)}) not counted here: pick All branches to include{" "}
                {pl.wholeLeftOut.count === 1 ? "it" : "them"}.
              </td>
            </tr>
          )}
          <Row
            label="Total expenses"
            amount={pl.expensesTotal}
            minus
            strong
            note="Cash Drawer expenses + Other expenses"
          />

          <tr className={styles.section}>
            <th colSpan={2} scope="colgroup">
              Salaries (closed cut-offs paid in these dates)
            </th>
          </tr>
          <Lines lines={pl.salaries} empty="No closed cut-off was paid in these dates." minus />
          <Row label="Total salaries" amount={pl.salariesTotal} minus strong />
          <tr className={styles.empty}>
            <td colSpan={2}>
              Total earnings on each payslip, before SSS, PhilHealth and Pag-IBIG. The shop&apos;s own share of those
              isn&apos;t recorded, so it isn&apos;t counted.
              {pl.openCutoffs > 0 &&
                ` ${pl.openCutoffs} cut-off${pl.openCutoffs === 1 ? " is" : "s are"} paid in these dates but still open: not counted until closed.`}
            </td>
          </tr>

          <tr className={`${styles.strong} ${styles.total}`}>
            <th scope="row">
              Net profit
              <span className={styles.note}>Gross profit − Total expenses − Total salaries</span>
            </th>
            <td className={pl.netProfit < 0 ? styles.loss : undefined}>{money(pl.netProfit)}</td>
          </tr>
        </tbody>
      </table>

      {pl.deposits.length > 0 && (
        <div className={styles.aside}>
          <h3 className={styles.asideTitle}>Moved to the bank (not an expense)</h3>
          <p className={styles.asideHint}>
            Cash Drawer entries with &quot;deposit&quot; in the name, e.g. Deposit to bank, GCash deposit. They lower
            the cash in the drawer but aren&apos;t costs, so they&apos;re left out above.
          </p>
          <table className={styles.statement}>
            <tbody>
              <Lines lines={pl.deposits} empty="" />
              <Row label="Total moved to the bank" amount={pl.depositsTotal} strong />
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
