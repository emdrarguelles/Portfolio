"use client";

import { useEffect, useRef } from "react";
import type { BlockMap, Point, Step } from "@/lib/block-map";
import styles from "./Nearby.module.css";

const PIXELS_PER_SECOND = 130;
/** Slower through a door, so there is time to see it open */
const THROUGH_A_DOOR = 55;
/** On the way up behind the glass */
const GOING_UP = 80;
const DOORS_OPEN_MS = 350;

/** The picture has four sets of steps, in this order */
const side = { front: 0, right: 1, back: 2, left: 3 };

/** Places things on the map by their share of it, so they stay put at any size */
export const placing = ({ width, height }: BlockMap["size"]) => {
  const place = ({ x, y }: Point) => ({ left: `${(x / width) * 100}%`, top: `${(y / height) * 100}%` });
  const fit = (box: Point & { width: number; height: number }) => ({
    ...place(box),
    width: `${(box.width / width) * 100}%`,
    height: `${(box.height / height) * 100}%`,
  });
  return { place, fit };
};
const same = (a: Point | undefined, b: Point | undefined) => a !== undefined && a.x === b?.x && a.y === b.y;

function sideFacing(from: Point, to: Point) {
  if (Math.abs(to.x - from.x) > Math.abs(to.y - from.y)) return to.x > from.x ? side.right : side.left;
  return to.y > from.y ? side.front : side.back;
}

// The customer on the map, and the doors that open for them. Given a new path, they walk back along their own
// trail to where the two ways part, then on to the new place, so they never cut through a building. An empty
// path is right outside our doors, and null is inside the shop, out of sight.
export function Walker({ map, path }: { map: BlockMap; path: Step[] | null }) {
  const { doors, greeting, hall, shopDoor } = map;
  const { place, fit } = placing(map.size);
  const person = useRef<HTMLSpanElement>(null);
  const entrances = useRef<(HTMLSpanElement | null)[]>([]);
  const hallFront = useRef<HTMLSpanElement>(null);
  const welcome = useRef<HTMLSpanElement>(null);
  /** The corners passed since the shop. The last point is the customer, and moves with them. */
  const trail = useRef<Step[]>([{ ...shopDoor }]);
  /** The corner they are on their way to, or null when they stand still or walk back */
  const heading = useRef<Step | null>(null);

  useEffect(() => {
    const { doors, doorstep, shopDoor } = map;
    const { place } = placing(map.size);
    const element = person.current;
    const cover = hallFront.current;
    const hello = welcome.current;
    if (!element || !cover || !hello) return;

    const way: Step[] = path ? [shopDoor, doorstep, ...path] : [shopDoor];
    const stand = (point: Point) => Object.assign(element.style, place(point));
    /** Opens the doors close to this point, closes the others, and says whether one is open */
    const openDoors = (point: Point) =>
      doors
        .map(({ threshold, reach }, i) => {
          const open = Math.hypot(point.x - threshold.x, point.y - threshold.y) < reach;
          const entrance = entrances.current[i];
          if (entrance) entrance.dataset.open = String(open);
          return open;
        })
        .includes(true);

    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      trail.current = way.map((point) => ({ ...point }));
      element.dataset.home = String(path === null);
      stand(way[way.length - 1]);
      return;
    }

    const steps = trail.current;
    let shared = 0;
    while (shared < steps.length && same(steps[shared], way[shared])) shared++;
    shared = Math.max(1, shared);

    // Already on the way to the next corner: keep going, instead of going back to the last one first
    let moving = shared === steps.length - 1 && same(heading.current ?? undefined, way[shared]);
    let cornersBack = moving ? 0 : steps.length - shared;
    const ahead = way.slice(shared);

    // From one place to another: every path turns off the same pavement, so go back only as far as the pavement, then
    // straight along it, and not to our door first. The third point of the trail is where they are on the pavement.
    const alongThePavement = shared === 2 && steps.length > 2 && way.length > 2;
    if (alongThePavement) {
      cornersBack = steps.length - 3;
      moving = cornersBack === 0;
    }
    if (cornersBack === 0 && ahead.length === 0) return;

    let frame = 0;
    let before = performance.now();
    let wait = steps.length === 1 ? DOORS_OPEN_MS : 0;

    function walk(now: number) {
      if (!element || !cover || !hello) return;
      const time = Math.min(now - before, 50);
      before = now;

      const here = steps[steps.length - 1];
      const atADoor = openDoors(here);
      hello.dataset.shown = String(path === null && steps.length <= 2 && atADoor);
      if (wait > 0) {
        wait -= time;
        frame = requestAnimationFrame(walk);
        return;
      }
      element.dataset.home = "false";

      let left = (time / 1000) * (atADoor ? THROUGH_A_DOOR : here.inside ? GOING_UP : PIXELS_PER_SECOND);
      while (left > 0) {
        const goingBack = cornersBack > 0;
        // A corner ahead: leave the last one behind in the trail and move a copy of it
        if (!goingBack && ahead.length > 0 && !moving) {
          // Along the pavement there is no corner to leave behind: only the point itself moves
          if (!alongThePavement || ahead.length < way.length - 2) {
            steps.push({ ...steps[steps.length - 1], inside: ahead[0].inside });
          }
          moving = true;
        }
        const goal = goingBack ? steps[steps.length - 2] : ahead[0];
        heading.current = goingBack ? null : (goal ?? null);
        if (!goal) {
          stand(steps[steps.length - 1]);
          if (steps.length === 1) entrances.current[0]?.setAttribute("data-open", "false"); // home: close our doors
          element.dataset.home = String(steps.length === 1);
          element.dataset.walking = "false";
          cover.dataset.shown = "false";
          element.style.setProperty("--side", String(side.front));
          return;
        }

        const me = steps[steps.length - 1];
        const distance = Math.hypot(goal.x - me.x, goal.y - me.y);
        cover.dataset.shown = String(me.inside === true);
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

    element.dataset.walking = "true";
    frame = requestAnimationFrame(walk);
    return () => cancelAnimationFrame(frame);
  }, [map, path]);

  return (
    <>
      {doors.map((door, i) => (
        <span
          key={door.picture}
          ref={(element) => {
            entrances.current[i] = element;
          }}
          className={styles.doors}
          style={{ ...fit(door.box), backgroundImage: `url("${door.picture}")` }}
          aria-hidden="true"
        />
      ))}
      <span
        ref={person}
        className={styles.walker}
        style={{ ...place(shopDoor), width: `${(32 / map.size.width) * 100}%` }}
        data-home="true"
        aria-hidden="true"
      />
      <span ref={hallFront} className={styles.hallFront} style={fit(hall)} aria-hidden="true" />
      <span ref={welcome} className={styles.welcome} style={place(greeting)} aria-hidden="true">
        Welcome back!
      </span>
    </>
  );
}
