"use client";
// LinesInput (client): the pro-rated 13th month lines in the 13th Month and
// Last Payslip forms. Each line = a monthly rate and the months paid at that
// rate; the amount (rate × months ÷ 12) shows as you type. Two lines when
// the rate changed during the year. The server checks again
// (checkThirteenthLines in lib/documents.ts).
import { LINES_MAX, MONTHS_MAX, thirteenthAmount } from "@/lib/documents";
import { formatPeso } from "@/lib/format";
import { moneyTyping, readMoney } from "@/lib/pay-info";
import styles from "./documents.module.css";

export type LineDraft = { rate: string; months: string };

/** Up to 2 decimals and 2 whole digits ("12", "2.5") */
const monthsTyping = (value: string) => moneyTyping(value).replace(/^(\d{2})\d+/, "$1");

/** The amount of a typed line, or null while it isn't a full line yet */
export function draftAmount(line: LineDraft): number | null {
  const rate = readMoney(line.rate);
  const months = readMoney(line.months);
  if (rate === null || months === null || rate <= 0 || months <= 0 || months > MONTHS_MAX) return null;
  return thirteenthAmount({ rate, months });
}

type LinesInputProps = {
  lines: LineDraft[];
  onChange: (lines: LineDraft[]) => void;
  disabled: boolean;
};

export default function LinesInput({ lines, onChange, disabled }: LinesInputProps) {
  const update = (i: number, change: Partial<LineDraft>) =>
    onChange(lines.map((l, j) => (j === i ? { ...l, ...change } : l)));

  return (
    <div className={styles.lines}>
      {lines.map((line, i) => {
        const amount = draftAmount(line);
        return (
          <div key={i} className={styles.lineRow}>
            <label>
              <span className={styles.label}>Monthly rate (₱)</span>
              <input
                className={styles.input}
                inputMode="decimal"
                autoComplete="off"
                placeholder="e.g. 15000"
                disabled={disabled}
                value={line.rate}
                onChange={(e) => update(i, { rate: moneyTyping(e.target.value) })}
              />
            </label>
            <label>
              <span className={styles.label}>Months at that rate</span>
              <input
                className={styles.input}
                inputMode="decimal"
                autoComplete="off"
                placeholder="e.g. 3"
                disabled={disabled}
                value={line.months}
                onChange={(e) => update(i, { months: monthsTyping(e.target.value) })}
              />
            </label>
            <span className={styles.lineAmount}>
              {amount === null ? "Amount: —" : `Amount: ${formatPeso(amount)} (rate × months ÷ 12)`}
            </span>
            <button
              type="button"
              className={styles.linkButton}
              disabled={disabled}
              onClick={() => onChange(lines.filter((_, j) => j !== i))}
            >
              Remove
            </button>
          </div>
        );
      })}
      <button
        type="button"
        className={styles.linkButton}
        disabled={disabled || lines.length >= LINES_MAX}
        onClick={() => onChange([...lines, { rate: "", months: "" }])}
      >
        + Add a line (another rate)
      </button>
    </div>
  );
}
