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
            <h3>Usually {fullServiceHours.usual}</h3>
            <p>
              Drop off before {cutOffs.sameDay} and you can usually collect the same day. Later drop-offs, and some on
              busy days, are ready the next day.
            </p>
          </li>
          <li>
            <h3>No rush fee, ever</h3>
            <p>Need your clothes for a flight, an event or work? Tell us. We never charge extra for a rush order.</p>
          </li>
          <li>
            <h3>Laundry for all</h3>
            <p>
              Comforters, denim, towels and delicates cost the same as everyday clothes. One load is one price, up to{" "}
              {maxKilosPerLoad} kg. Big comforters go in our extra-large machine.
            </p>
          </li>
        </ul>
      </div>
      <MachineTimes minutes={catalog.minutes} />
    </section>
  );
}
