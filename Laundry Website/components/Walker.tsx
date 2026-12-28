"use client";

import { useEffect, useRef } from "react";
import { mapSize, shopDoor, type Point, type Step } from "@/lib/block-map";
import styles from "./Nearby.module.css";

const PIXELS_PER_SECOND = 130;

/** The picture has four sets of steps, in this order */
const side = { front: 0, right: 1, back: 2, left: 3 };

const place = ({ x, y }: Point) => ({ left: `${(x / mapSize.width) * 100}%`, top: `${(y / mapSize.height) * 100}%` });

function sideFacing(from: Point, to: Point) {
  if (Math.abs(to.x - from.x) > Math.abs(to.y - from.y)) return to.x > from.x ? side.right : side.left;
  return to.y > from.y ? side.front : side.back;
}

// The customer on the map. Given a new path, they walk back along their own trail to where the two ways part, then on
// to the new place, so they never cut through a building.
export function Walker({ path }: { path: Step[] }) {
  const person = useRef<HTMLSpanElement>(null);
  /** The corners passed since the door. The last point is the customer, and moves with them. */
  const trail = useRef<Step[]>([{ ...shopDoor }]);

  useEffect(() => {
    const element = person.current;
    if (!element) return;

    const way: Step[] = [shopDoor, ...path];
    const stand = (point: Point) => Object.assign(element.style, place(point));

    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      trail.current = way.map((point) => ({ ...point }));
      stand(way[way.length - 1]);
      return;
    }

    const steps = trail.current;
    let shared = 0;
    while (shared < steps.length && steps[shared].x === way[shared]?.x && steps[shared].y === way[shared]?.y) shared++;
    let cornersBack = Math.max(0, steps.length - Math.max(1, shared));
    const ahead = way.slice(Math.max(1, shared));

    let frame = 0;
    let before = performance.now();

    function walk(now: number) {
      if (!element) return;
      let left = (Math.min(now - before, 50) / 1000) * PIXELS_PER_SECOND;
      before = now;

      while (left > 0) {
        const goingBack = cornersBack > 0;
        // A corner ahead: leave the last one behind in the trail and move a copy of it
        if (!goingBack && ahead.length > 0 && !moving) {
          steps.push({ ...steps[steps.length - 1], inside: ahead[0].inside });
          moving = true;
        }
        const goal = goingBack ? steps[steps.length - 2] : ahead[0];
        if (!goal) {
          stand(steps[steps.length - 1]);
          element.dataset.walking = "false";
          element.dataset.inside = "false";
          element.style.setProperty("--side", String(side.front));
          return;
        }

        const me = steps[steps.length - 1];
        const distance = Math.hypot(goal.x - me.x, goal.y - me.y);
        element.dataset.inside = String(me.inside === true);
        if (distance > 0) element.style.setProperty("--side", String(sideFacing(me, goal)));

        if (distance > left) {
          me.x += ((goal.x - me.x) / distance) * left;
          me.y += ((goal.y - me.y) / distance) * left;
          left = 0;
        } else {
          left -= distance;
          me.x = goal.x;
          me.y = goal.y;
          if (goingBack) {
            steps.pop();
            cornersBack--;
          } else {
            ahead.shift();
            moving = false;
          }
        }
      }

      stand(steps[steps.length - 1]);
      frame = requestAnimationFrame(walk);
    }

    let moving = false;
    element.dataset.walking = "true";
    frame = requestAnimationFrame(walk);
    return () => cancelAnimationFrame(frame);
  }, [path]);

  return <span ref={person} className={styles.walker} style={place(shopDoor)} aria-hidden="true" />;
}
