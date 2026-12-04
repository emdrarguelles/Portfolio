// Sign-in bubbles: when each one pops (pure, no browser or files, so the
// check scripts can test it). Used by app/(auth)/login/Bubbles.tsx.
//
// A bubble's rise takes `rise` seconds from the bottom to just past the top.
// Each time round it pops at a new random point between POP_FROM and POP_TO
// of the way up, then waits a random WAIT_MIN–WAIT_MAX seconds off-screen
// before rising again. `rand` is Math.random in the browser.

/** 60% of the way up: pops stay in the upper part of the page (developer, 2026-12-04) */
export const POP_FROM = 0.6;
/**
 * Near the top edge (the rise reaches it at about 0.92). Not later: the
 * fastest bubble (10 s) must still be rising for POP_SHOW after it pops,
 * or the pop lines would jump back to the bottom with it.
 */
export const POP_TO = 0.9;
export const WAIT_MIN = 0.3;
export const WAIT_MAX = 2.5;
/** How long the pop (flash, lines, shimmer) shows before the bubble starts again, in seconds */
export const POP_SHOW = 0.9;

const between = (rand: () => number, low: number, high: number) => low + rand() * (high - low);

/**
 * The first pop, when the script takes over a bubble that is already
 * `progress` (0–1) of the way up: seconds from now. Never in the past and
 * never below POP_FROM; a bubble already near the top pops within a moment.
 */
export function firstPopIn(progress: number, rise: number, rand: () => number): number {
  const p = Math.min(Math.max(progress, 0), 1);
  const earliest = Math.max(p + 0.03, POP_FROM);
  if (earliest >= POP_TO) return between(rand, 0.1, 0.4);
  return (between(rand, earliest, POP_TO) - p) * rise;
}

/** After a pop: how long it waits off-screen, and when (from the restart) the next pop comes, in seconds */
export function nextRound(rise: number, rand: () => number): { wait: number; popIn: number } {
  const wait = between(rand, WAIT_MIN, WAIT_MAX);
  return { wait, popIn: wait + between(rand, POP_FROM, POP_TO) * rise };
}

/**
 * The cartoon pop lines: `count` directions in degrees, evenly spaced all
 * the way round, the whole star turned a little per bubble (seed) so they
 * don't all look the same. Fixed per bubble, so the server and the
 * browser draw the same thing.
 */
export function popLineAngles(count: number, seed: number): number[] {
  const step = 360 / count;
  const turn = ((seed * 13) % 10) * (step / 10);
  return Array.from({ length: count }, (_, k) => Math.round((k * step + turn) * 10) / 10);
}

// ---------- Tapping a bubble ----------

/** A tap counts this far outside a bubble's circle, all round (px) */
export const TAP_MARGIN = 16;
/** Smallest tap circle, as a radius (px): a target at least 50 px across */
export const TAP_MIN_RADIUS = 25;
/** Extra room below a bubble, for it rising while you aim (px) */
export const TAP_LEAD = 20;

/** A bubble where it is on screen right now: middle (px) and radius */
export type BubbleSpot = { cx: number; cy: number; r: number; popping: boolean };

/**
 * Which bubble a tap at (x, y) pops: index, or -1 for none. A tap counts
 * for a bubble inside its circle widened by TAP_MARGIN (at least
 * TAP_MIN_RADIUS), or inside the same circle moved TAP_LEAD down. Of the
 * bubbles it counts for, the one whose middle is nearest the tap wins,
 * so a small bubble seen through a big one can be popped. Bubbles already
 * popping are skipped. Screen y grows downwards.
 */
export function pickBubble(x: number, y: number, spots: readonly BubbleSpot[]): number {
  let best = -1;
  let bestDistance = Infinity;
  spots.forEach((s, i) => {
    if (s.popping) return;
    const reach = Math.max(s.r + TAP_MARGIN, TAP_MIN_RADIUS);
    const distance = Math.hypot(x - s.cx, y - s.cy);
    const below = Math.hypot(x - s.cx, y - (s.cy + TAP_LEAD));
    if (Math.min(distance, below) > reach) return;
    if (distance < bestDistance) {
      best = i;
      bestDistance = distance;
    }
  });
  return best;
}
