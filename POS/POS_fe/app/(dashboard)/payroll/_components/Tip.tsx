"use client";
// Tip: the "who / when" of a mark or an approved OT on Payroll → Cut-off,
// shown by the shared HoverTip on hover, or on tap / keyboard focus
// (tablets have no hover), so each day row stays one line (developer,
// 2026-12-03: the day table must fit a full screen). `tappable` makes plain
// content (a badge, a number) focusable so a tap shows the note; leave it
// off when the content is already a control (the OT picker). The note is
// also read out by screen readers. No tip text = just the content.
import HoverTip from "@/components/ui/HoverTip";
import styles from "./cutoff.module.css";

type TipProps = { tip: string | null; tappable?: boolean; children: React.ReactNode };

export default function Tip({ tip, tappable = true, children }: TipProps) {
  if (!tip) return <>{children}</>;
  return (
    <HoverTip tip={tip} className={styles.tipWrap}>
      {tappable ? (
        <span className={styles.tipTarget} tabIndex={0}>
          {children}
        </span>
      ) : (
        children
      )}
      <span className="sr-only">{tip}</span>
    </HoverTip>
  );
}
