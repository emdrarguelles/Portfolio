"use client";

import type { MouseEvent, ReactNode } from "react";

const MOST_DEGREES = 5;

// A small extra: click the board and the spot you pressed dips back, then it settles.
// The further from the middle, the bigger the sway. Links inside keep working.
export function Swaying({ className, children }: { className?: string; children: ReactNode }) {
  function sway(event: MouseEvent<HTMLDivElement>) {
    const pressedByKeyboard = event.detail === 0;
    if (pressedByKeyboard || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const board = event.currentTarget;
    const box = board.getBoundingClientRect();
    // -1 at the left or top edge, 0 in the middle, 1 at the right or bottom edge
    const across = ((event.clientX - box.left) / box.width) * 2 - 1;
    const down = ((event.clientY - box.top) / box.height) * 2 - 1;
    const tilt = (strength: number) =>
      `perspective(1200px) rotateX(${-down * MOST_DEGREES * strength}deg) rotateY(${across * MOST_DEGREES * strength}deg)`;

    board.getAnimations().forEach((animation) => animation.cancel());
    board.animate(
      { transform: [tilt(0), tilt(1), tilt(-0.45), tilt(0.15), tilt(0)], offset: [0, 0.2, 0.5, 0.78, 1] },
      { duration: 900, easing: "ease-in-out" },
    );
  }

  return (
    <div className={className} onClick={sway}>
      {children}
    </div>
  );
}
