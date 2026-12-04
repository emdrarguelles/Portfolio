"use client";
// StepTabs (client): the Register steps (1 Services / 2 Options / 3 Add-ons
// / 4 Delivery / 5 Payment to start; managers add, rename, reorder and hide
// them on the Items page). Numbered by position. Staff can jump to any
// step; the order is a guide, not a lock.
import type { RegisterStep, StepId } from "@/lib/items";
import styles from "../register.module.css";

type StepTabsProps = {
  /** Shown steps, in order */
  steps: RegisterStep[];
  /** null while searching: no tab is active */
  active: StepId | null;
  onSelect: (step: StepId) => void;
};

export default function StepTabs({ steps, active, onSelect }: StepTabsProps) {
  return (
    <div className={styles.stepTabs} role="tablist" aria-label="Register headers">
      {steps.map((step, i) => {
        const selected = step.id === active;
        return (
          <button
            key={step.id}
            type="button"
            role="tab"
            aria-selected={selected}
            className={selected ? `${styles.stepTab} ${styles.stepTabActive}` : styles.stepTab}
            onClick={() => onSelect(step.id)}
          >
            <span className={styles.stepNumber}>{i + 1}</span>
            {step.label}
          </button>
        );
      })}
    </div>
  );
}
