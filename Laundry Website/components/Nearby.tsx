"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { OutsideLink } from "./OutsideLink";
import { Walker } from "./Walker";
import { mapSize, shopDoor, signs, spots, streets, youAreHere, type Step } from "@/lib/block-map";
import type { Suggestion } from "@/lib/nearby";
import { todayInCebu } from "@/lib/today";
import styles from "./Nearby.module.css";

const times = [
  { label: "30 minutes", minutes: 30 },
  { label: "1 hour", minutes: 60 },
  { label: "All afternoon", minutes: Infinity },
];

const atTheShop: Step[] = [];
const neverChanges = () => () => {};
const anyOf = <T,>(list: T[]): T | undefined => list[Math.floor(Math.random() * list.length)];
const across = (pixels: number) => `${(pixels / mapSize.width) * 100}%`;
const down = (pixels: number) => `${(pixels / mapSize.height) * 100}%`;

// The shop's front desk: a map of our block with things to do while the laundry is being done. Pick a place, and a
// customer walks there from our door.
//
// The site is plain files, made once. The visitor's browser compares the dates again, so a finished event comes down
// without a new release. `builtOn` is the date in those files: React needs the same first drawing in both places.
export function Nearby({ suggestions, builtOn }: { suggestions: Suggestion[]; builtOn: string }) {
  const [picked, setPicked] = useState<Suggestion | null>(null);
  const [minutes, setMinutes] = useState(Infinity);
  const view = useRef<HTMLDivElement>(null);
  const today = useSyncExternalStore(neverChanges, todayInCebu, () => builtOn);

  const current = suggestions.filter((item) => !item.ends || item.ends >= today);
  const inTime = current.filter((item) => item.minutes <= minutes);

  /** On phones the map is wider than the screen: this brings a part of it to the middle */
  function lookAt(x: number, behavior: ScrollBehavior) {
    const box = view.current;
    box?.scrollTo({ left: (x / mapSize.width) * box.scrollWidth - box.clientWidth / 2, behavior });
  }

  useEffect(() => lookAt(shopDoor.x, "instant"), []);

  if (current.length === 0) return null;

  function pick(item: Suggestion) {
    const { x, width } = spots[item.spot].box;
    const lessMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setPicked(item);
    lookAt(x + width / 2, lessMotion ? "instant" : "smooth");
  }

  function haveTime(most: number) {
    setMinutes(most);
    if (picked && picked.minutes > most) setPicked(null);
  }

  function surprise() {
    const other = anyOf(inTime.filter((item) => item !== picked));
    if (other) pick(other);
  }

  return (
    <section id="nearby" className={`bubbles ${styles.nearby}`}>
      <div className={`container ${styles.layout}`}>
        <div className={styles.words}>
          <h2>Things to do while you wait</h2>
          <p>Pick a place on the map, and let’s take a walk.</p>
        </div>

        <div className={styles.times} role="group" aria-label="How much time do you have?">
          <span aria-hidden="true">I have</span>
          {times.map((time) => (
            <button
              key={time.label}
              type="button"
              aria-pressed={minutes === time.minutes}
              onClick={() => haveTime(time.minutes)}
            >
              {time.label}
            </button>
          ))}
          <button type="button" className={styles.surprise} onClick={surprise}>
            Surprise me
          </button>
        </div>

        <div ref={view} className={styles.view}>
          <div className={styles.map} role="group" aria-label="Map of our block">
            {streets.map((street) => (
              <span
                key={street.text}
                className={`${styles.street} ${street.upright ? styles.upright : ""}`}
                style={{ left: across(street.x), top: down(street.y) }}
                aria-hidden="true"
              >
                {street.text}
              </span>
            ))}
            {signs.map((sign) => (
              <span
                key={sign.text}
                className={styles.sign}
                style={{ left: across(sign.x), top: down(sign.y) }}
                aria-hidden="true"
              >
                {sign.text}
              </span>
            ))}
            <span className={styles.here} style={{ left: across(youAreHere.x), top: down(youAreHere.y) }}>
              You are here
            </span>
            {current.map((item) => {
              const { box, label = { x: box.x + box.width / 2, y: box.y + box.height / 2 } } = spots[item.spot];
              return (
                <button
                  key={item.spot}
                  type="button"
                  className={styles.spot}
                  style={{ left: across(box.x), top: down(box.y), width: across(box.width), height: down(box.height) }}
                  aria-pressed={item === picked}
                  disabled={item.minutes > minutes}
                  onClick={() => pick(item)}
                >
                  <span
                    style={{
                      left: `${((label.x - box.x) / box.width) * 100}%`,
                      top: `${((label.y - box.y) / box.height) * 100}%`,
                    }}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
            <Walker path={picked ? spots[picked.spot].path : atTheShop} />
          </div>
        </div>

        <div className={styles.bubble} aria-live="polite" aria-atomic="true">
          {picked ? (
            <>
              <h3>{picked.title}</h3>
              <p className={styles.place}>
                {picked.place}
                <span>{picked.where}</span>
              </p>
              <p>{picked.text}</p>
              {picked.actions && (
                <p className={styles.actions}>
                  {picked.actions.map((action) => (
                    <OutsideLink key={action.href} href={action.href}>
                      {action.label}
                    </OutsideLink>
                  ))}
                </p>
              )}
            </>
          ) : (
            <>
              <h3>Where to?</h3>
              <p>Tell us how much time you have, or tap “Surprise me” and we’ll choose for you.</p>
            </>
          )}
        </div>

        <p className={styles.note}>
          Our neighbors run these places, so please check times and prices with them. Not drawn to scale. Map data ©{" "}
          <OutsideLink href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</OutsideLink>
        </p>
      </div>
    </section>
  );
}
