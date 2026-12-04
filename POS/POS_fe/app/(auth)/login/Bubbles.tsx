"use client";
// Bubbles (client): the sign-in page's moving background. 40 soap bubbles,
// small and big, float up behind the card and cross over each other:
// clear in the middle, the logo's royal blue and navy in a thin rim, a white
// shine top-left and a glint bottom-right, a faint rainbow sheen turning
// round the rim. Each wobbles as it rises (all CSS, login.module.css).
//
// Popping (developer, 2026-12-04: at a random point, like a real bubble):
// the script below picks, each time round, a random height for each bubble
// to pop at (lib/bubbles.ts). A pop = the bubble vanishes in a blink,
// a bright flash, 8 cartoon pop lines shoot out in a starburst, a shimmer
// spreads; then it
// waits a moment off-screen and rises again. Until the script runs (the
// first moment on the page) the CSS pops them at the top instead.
// Tapping or clicking a bubble pops it straight away (developer, 2026-12-04):
// judged by distance, nearest middle wins; taps on the card never count.
// Less motion asked for: nothing moves or pops, and the script does
// nothing. Decoration only: hidden from screen readers.
//
// Layers, each with its own animation (one transform each):
//   .bubble  rises and drifts      (--rise, --delay; restarted by the script)
//   .pop     CSS-only pop at the top (off once the script runs)
//   .wobble  squash and stretch    (--wobble)
//   .film    the look; ::before rainbow sheen (turns), ::after shine
//   .burst   CSS-only flash ring    (off once the script runs)
//   .flash, .line, .mist: the flash, pop lines and shimmer of the script's pop (.popped)
import { useEffect, useRef } from "react";
import { POP_SHOW, firstPopIn, nextRound, pickBubble, popLineAngles } from "@/lib/bubbles";
import styles from "./login.module.css";

// left (%), size (px), seconds to rise, start delay (s), sideways drift (px)
const BUBBLES: [number, number, number, number, number][] = [
  [2, 70, 19, -3, 30],
  [4, 30, 12, -4, 16],
  [6, 22, 11, -6, -14],
  [8, 48, 16, -11, -22],
  [10, 120, 27, -20, 40],
  [12, 26, 11, -7, 14],
  [14, 36, 14, -9, -20],
  [17, 88, 23, -21, -34],
  [19, 54, 17, -13, 26],
  [21, 38, 14, -3, 20],
  [23, 20, 10, -2, 12],
  [27, 96, 24, -14, -34],
  [30, 24, 10, -9, -12],
  [32, 44, 16, -4, -24],
  [34, 60, 19, -15, 28],
  [36, 28, 12, -8, 18],
  [39, 32, 13, -6, -18],
  [41, 140, 30, -24, 46],
  [45, 26, 11, -1, -16],
  [47, 100, 25, -12, 38],
  [50, 64, 20, -16, -30],
  [52, 22, 10, -4, 12],
  [54, 34, 13, -10, 20],
  [58, 84, 22, -6, 32],
  [60, 46, 15, -13, -24],
  [62, 22, 10, -5, -12],
  [66, 128, 28, -11, -44],
  [69, 28, 12, -2, 16],
  [71, 40, 15, -15, 22],
  [73, 116, 27, -23, -40],
  [75, 58, 18, -7, -28],
  [79, 24, 11, -3, 14],
  [81, 36, 14, -8, 22],
  [83, 104, 25, -19, 36],
  [87, 32, 13, -12, -18],
  [89, 52, 17, -17, -26],
  [91, 76, 21, -2, -32],
  [93, 20, 10, -6, 12],
  [95, 46, 16, -9, 24],
  [98, 112, 26, -17, -38],
];

const POP_LINES = 8;

export default function Bubbles() {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = box.current;
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timers = new Set<number>();
    const later = (seconds: number, run: () => void) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        run();
      }, seconds * 1000);
      timers.add(id);
      return id;
    };
    const cancel = (id: number | undefined) => {
      if (id === undefined) return;
      window.clearTimeout(id);
      timers.delete(id);
    };
    const offs: (() => void)[] = [];

    const els = Array.from(root.children) as HTMLElement[];
    const popNow: (() => void)[] = []; // per bubble: pop it now (a tap)
    els.forEach((el, i) => {
      const rise = BUBBLES[i][2];
      let nextPop: number | undefined; // this bubble's planned pop
      const pop = () => {
        nextPop = undefined;
        el.classList.add(styles.popped);
        later(POP_SHOW, () => {
          // Start again from the bottom (off-screen), after a short wait
          const { wait, popIn } = nextRound(rise, Math.random);
          el.classList.remove(styles.popped);
          el.style.setProperty("--delay", `${wait}s`);
          el.style.animation = "none";
          void el.offsetWidth; // let the browser forget the old rise
          el.style.animation = ""; // the class's rise again, from the bottom
          nextPop = later(popIn, pop);
        });
      };
      // Already part-way up (the CSS started it): pop it somewhere above here
      const running = el.getAnimations()[0];
      const at = typeof running?.currentTime === "number" ? running.currentTime / 1000 : 0;
      nextPop = later(firstPopIn((((at % rise) + rise) % rise) / rise, rise, Math.random), pop);

      // A tap: pops now instead of at its planned height
      popNow[i] = () => {
        cancel(nextPop);
        pop();
      };
    });

    // Taps are judged by distance (lib/bubbles.ts, pickBubble): a round
    // area a bit bigger than each bubble, extra room below it (it rises
    // while you aim), nearest middle wins. One listener on the page
    // background: a tap on the sign-in card has the card as its target, so
    // it is never a bubble tap. pointerdown: the moment a finger or the
    // mouse goes down.
    const page = root.parentElement;
    const spots = () =>
      els.map((el) => {
        const box = el.getBoundingClientRect();
        return {
          cx: box.left + box.width / 2,
          cy: box.top + box.height / 2,
          r: box.width / 2,
          popping: el.classList.contains(styles.popped),
        };
      });
    const onDown = (e: PointerEvent) => {
      if (e.target !== page) return;
      const i = pickBubble(e.clientX, e.clientY, spots());
      if (i >= 0) popNow[i]();
    };
    // Mouse: a pointing hand over a bubble (checked once per frame at most)
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || frame || !page) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        page.style.cursor = e.target === page && pickBubble(e.clientX, e.clientY, spots()) >= 0 ? "pointer" : "";
      });
    };
    if (page) {
      page.addEventListener("pointerdown", onDown);
      page.addEventListener("pointermove", onMove);
      offs.push(() => {
        page.removeEventListener("pointerdown", onDown);
        page.removeEventListener("pointermove", onMove);
        window.cancelAnimationFrame(frame);
        page.style.cursor = "";
      });
    }
    root.dataset.live = "1"; // the CSS pop at the top steps aside

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      offs.forEach((off) => off());
      delete root.dataset.live;
    };
  }, []);

  return (
    <div ref={box} className={styles.bubbles} aria-hidden="true">
      {BUBBLES.map(([left, size, rise, delay, drift], i) => (
        <span
          key={i}
          className={styles.bubble}
          style={
            {
              left: `${left}%`,
              width: size,
              height: size,
              "--size": `${size}px`,
              "--rise": `${rise}s`,
              "--delay": `${delay}s`,
              "--drift": `${drift}px`,
              "--wobble": `${2.4 + (i % 5) * 0.4}s`,
              "--spin": i % 2 ? "reverse" : "normal",
            } as React.CSSProperties
          }
        >
          <span className={styles.pop}>
            <span className={styles.wobble}>
              <span className={styles.film} />
            </span>
          </span>
          <span className={styles.burst} />
          <span className={styles.flash} />
          <span className={styles.mist} />
          {popLineAngles(POP_LINES, i).map((angle, k) => (
            <span key={k} className={styles.line} style={{ "--angle": `${angle}deg` } as React.CSSProperties} />
          ))}
        </span>
      ))}
    </div>
  );
}
