"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { OutsideLink } from "./OutsideLink";
import { placing, Walker } from "./Walker";
import { phoneMaps, wideMap, type SpotId, type Step } from "@/lib/block-map";
import type { Suggestion } from "@/lib/nearby";
import { todayInCebu } from "@/lib/today";
import styles from "./Nearby.module.css";

/** No corners to pass: just outside our doors */
const outsideTheShop: Step[] = [];
const neverChanges = () => () => {};

/** "Surprise me" makes this round, in this order: out to the left, back past us to the right, then home again */
const tour: (SpotId | "home")[] = ["water", "store", "gas", "mall", "hotel", "home"];

const PHONE = "(max-width: 47.99rem) and (orientation: portrait)";
/** What a phone shows besides the map, in rem: the header, the words, the box, and the note */
const REST_OF_PHONE = 21;
/** Which phone map: the tallest one that leaves room for the rest of the section. -1 on larger screens. */
function phoneMapThatFits() {
  if (!matchMedia(PHONE).matches) return -1;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const room = innerHeight - REST_OF_PHONE * rem;
  const fits = phoneMaps.findLastIndex(({ size }) => (innerWidth * size.height) / size.width <= room);
  return Math.max(fits, 0);
}
const whenScreenChanges = (tell: () => void) => {
  addEventListener("resize", tell);
  return () => removeEventListener("resize", tell);
};

// The shop's front desk: a map of our block with things to do while the laundry is being done. A click
// anywhere on the map brings a customer out of our doors, and they walk to the place that is picked. A click on our
// own shop sends them back in.
//
// The site is plain files, made once. The visitor's browser compares the dates again, so a finished event comes down
// without a new release. `builtOn` is the date in those files: React needs the same first drawing in both places.
export function Nearby({ suggestions, builtOn }: { suggestions: Suggestion[]; builtOn: string }) {
  const [picked, setPicked] = useState<Suggestion | null>(null);
  const [outside, setOutside] = useState(false);
  const nextStop = useRef(0);
  const phone = useSyncExternalStore(whenScreenChanges, phoneMapThatFits, () => -1);
  const today = useSyncExternalStore(neverChanges, todayInCebu, () => builtOn);

  const current = suggestions.filter((item) => !item.ends || item.ends >= today);

  if (current.length === 0) return null;

  const map = phoneMaps[phone] ?? wideMap;
  const { shop, signs, spots, streets, youAreHere } = map;
  const { place, fit } = placing(map.size);

  function pick(item: Suggestion) {
    setPicked(item);
    setOutside(true);
  }

  /** A click on our own shop: back inside, or out again */
  function visitShop() {
    setPicked(null);
    setOutside(!outside);
  }

  function surprise() {
    for (let i = 0; i < tour.length; i++) {
      const stop = (nextStop.current + i) % tour.length;
      const item = current.find((one) => one.spot === tour[stop]);
      const goingHome = tour[stop] === "home" && outside;
      if (!goingHome && (!item || item === picked)) continue;
      nextStop.current = stop + 1;
      if (item) pick(item);
      else visitShop();
      return;
    }
  }

  return (
    <section id="nearby" className={`bubbles ${styles.nearby}`}>
      <div className={`container ${styles.layout}`}>
        <div className={styles.words}>
          <h2>Dropped off your laundry?</h2>
          <p>Here are some things to do while you wait. Pick a place on the map, and let’s take a walk.</p>
        </div>

        <button type="button" className={styles.surprise} onClick={surprise}>
          Surprise me
        </button>

        <div className={styles.view}>
          <div
            className={styles.map}
            style={{ aspectRatio: `${map.size.width} / ${map.size.height}`, backgroundImage: `url("${map.picture}")` }}
            data-phone={phone >= 0}
            role="group"
            aria-label="Map of our block"
            onClick={() => setOutside(true)}
          >
            {streets.map((street) => (
              <span
                key={street.text}
                className={`${styles.street} ${street.upright ? styles.upright : ""}`}
                style={place(street)}
                aria-hidden="true"
              >
                {street.text}
              </span>
            ))}
            {signs.map((sign) => (
              <span key={sign.text} className={styles.sign} style={place(sign)} aria-hidden="true">
                {sign.text}
              </span>
            ))}
            <span className={styles.here} style={place(youAreHere)}>
              You are here
            </span>
            <button
              type="button"
              className={styles.spot}
              style={fit(shop)}
              aria-label={outside ? "The Laundry Butler: go back inside" : "The Laundry Butler: step outside"}
              onClick={(event) => {
                event.stopPropagation(); // the map itself would send them out again
                visitShop();
              }}
            />
            {current.map((item) => {
              const { box, label = { x: box.x + box.width / 2, y: box.y + box.height / 2 } } = spots[item.spot];
              return (
                <button
                  key={item.spot}
                  type="button"
                  className={styles.spot}
                  style={fit(box)}
                  aria-pressed={item === picked}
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
            <span className={styles.front} style={{ backgroundImage: `url("${map.front}")` }} aria-hidden="true" />
            <Walker
              key={map.picture}
              map={map}
              path={picked ? spots[picked.spot].path : outside ? outsideTheShop : null}
            />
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
              <p>
                {picked.text}
                {picked.more && <span className={styles.more}> {picked.more}</span>}
              </p>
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
              <p>Tap any place on the map, or tap “Surprise me” and we’ll choose for you.</p>
              <p className={styles.more}>Need a reminder of what we offer?</p>
              <p className={styles.actions}>
                <a href="#prices">See our menu</a>
              </p>
            </>
          )}
        </div>

        <p className={styles.note}>
          Please check times and prices with each place. Not to scale. Map data ©{" "}
          <OutsideLink href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</OutsideLink>
        </p>
      </div>
    </section>
  );
}
