"use client";
// ApproveOt (client): the Approved OT picker on a day row (Payroll →
// Cut-off). Whole hours from 0 to the suggested amount; picking saves at
// once (approveOtAction checks it all again).
import { useState, useTransition } from "react";
import { approveOtAction } from "../actions";
import styles from "./cutoff.module.css";

type ApproveOtProps = { staffId: string; date: string; max: number; value: number };

export default function ApproveOt({ staffId, date, max, value }: ApproveOtProps) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <select
        className={styles.otSelect}
        aria-label={`Approved overtime hours for ${date}`}
        value={value}
        disabled={pending}
        onChange={(e) => {
          const hours = Number(e.target.value);
          setError(null);
          startTransition(async () => {
            const result = await approveOtAction(staffId, date, hours);
            if (!result.ok) setError(result.error);
          });
        }}
      >
        {Array.from({ length: max + 1 }, (_, h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
      {error && (
        <span className={styles.cellError} role="alert">
          {error}
        </span>
      )}
    </>
  );
}
