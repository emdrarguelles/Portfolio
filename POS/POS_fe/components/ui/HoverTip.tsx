"use client";
// HoverTip (client): a small label shown above whatever it wraps while the
// mouse is over it, e.g. why a button is off ("Pick a customer or Walk-in
// first"). The label is drawn on the page itself (a portal into <body>,
// position: fixed), on top of every panel, so a scrolling panel's edges
// can't cut it off. It's nudged in to stay inside the screen.
//
// It wraps the button in a <span> because a disabled button gets no mouse
// events in some browsers; the wrapper still does. It also shows while the
// button inside has keyboard focus. A "\n" in the tip starts a new line.
// No tip = renders just the wrapper.
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./HoverTip.module.css";

type HoverTipProps = {
  /** The label; null / undefined = no label */
  tip: string | null | undefined;
  className?: string;
  children: React.ReactNode;
};

const EDGE = 8; // px kept clear of the screen edge
const GAP = 6; // px between the label and the button

export default function HoverTip({ tip, className, children }: HoverTipProps) {
  const anchorRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);

  // Once the label is drawn, measure it and keep it inside the screen
  useLayoutEffect(() => {
    if (!at || !tipRef.current || !anchorRef.current) return;
    const anchor = anchorRef.current.getBoundingClientRect();
    const width = tipRef.current.offsetWidth;
    const height = tipRef.current.offsetHeight;
    const centered = anchor.left + anchor.width / 2 - width / 2;
    const left = Math.min(Math.max(centered, EDGE), window.innerWidth - width - EDGE);
    // Above the button; below it if there's no room above
    const above = anchor.top - height - GAP;
    const top = above >= EDGE ? above : anchor.bottom + GAP;
    if (left !== at.left || top !== at.top) setAt({ left, top });
  }, [at]);

  return (
    <span
      ref={anchorRef}
      className={className}
      onMouseEnter={() => tip && setAt({ left: -9999, top: -9999 })}
      onMouseLeave={() => setAt(null)}
      onFocus={() => tip && setAt({ left: -9999, top: -9999 })}
      onBlur={() => setAt(null)}
    >
      {children}
      {tip &&
        at &&
        createPortal(
          <div ref={tipRef} className={styles.tip} style={{ left: at.left, top: at.top }} role="tooltip">
            {tip}
          </div>,
          document.body,
        )}
    </span>
  );
}
