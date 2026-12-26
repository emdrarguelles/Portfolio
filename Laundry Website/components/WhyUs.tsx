import { MachineTimes } from "./MachineTimes";
import type { Catalog } from "@/lib/catalog";
import styles from "./WhyUs.module.css";

// Three facts the price list can't show, from Ed and the shop's "Laundry for all" poster.
// They say what the shop does, never what other shops do.
export function WhyUs({ catalog }: { catalog: Catalog }) {
  const { fullServiceHours, cutOffs, maxKilosPerLoad } = catalog;

  return (
    <section id="why-us" className={`bubbles ${styles.why}`}>
      <div className={`container ${styles.words}`}>
        <h2>Why The Laundry Butler</h2>
        <ul className={styles.reasons}>
          <li>
            <h3>{fullServiceHours.usual}</h3>
            <p>
              That’s our standard turnaround time. As long as you drop it off before {cutOffs.sameDay}, it should be
              ready the same day. On busier days, it takes {fullServiceHours.busy} or it will be ready by the next day.
            </p>
          </li>
          <li>
            <h3>No rush fee, ever</h3>
            <p>
              Need your laundry for a flight, an event, or work? Please let us know and we’ll do our best to get it to
              you sooner. A rush order never costs extra.
            </p>
          </li>
          <li>
            <h3>Laundry for all</h3>
            <p>
              Comforters, denim, towels, and delicates cost the same as everyday clothes: one price per load, up to{" "}
              {maxKilosPerLoad}&nbsp;kg.
            </p>
          </li>
        </ul>
      </div>
      <MachineTimes minutes={catalog.minutes} />
    </section>
  );
}
