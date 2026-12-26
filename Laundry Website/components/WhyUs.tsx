import { MachineTimes } from "./MachineTimes";
import type { Catalog } from "@/lib/catalog";
import styles from "./WhyUs.module.css";

// Three facts the price list can't show, from Ed and the shop's "Laundry for all" poster, each on a folded napkin.
// They say what the shop does, never what other shops do. The heading alone says the main point; a tap unfolds the
// rest. <details> does the opening, and the shared name keeps only one open. The longer answers are in Questions.
export function WhyUs({ catalog }: { catalog: Catalog }) {
  const { fullServiceHours, cutOffs, maxKilosPerLoad } = catalog;
  const reasons = [
    {
      title: `Ready in ${fullServiceHours.usual}`,
      more: `Drop it off before ${cutOffs.sameDay} and it should be ready the same day. Busier days take longer.`,
    },
    {
      title: "No rush fee, ever",
      more: "Flight, event, or work? Let us know and we’ll do our best to have it ready sooner.",
    },
    {
      title: "Laundry for all",
      more: `Comforters, denim, towels, and delicates all cost the same: one price per load, up to ${maxKilosPerLoad}\u00a0kg.`,
    },
  ];

  return (
    <section id="why-us" className={`bubbles ${styles.why}`}>
      <div className={`container ${styles.words}`}>
        <h2>Why The Laundry Butler</h2>
        <ul className={styles.reasons}>
          {reasons.map((reason, index) => (
            <li key={reason.title}>
              {/* The first one starts open, to show that they do */}
              <details name="reasons" className={styles.napkin} open={index === 0}>
                <summary>
                  <h3>{reason.title}</h3>
                </summary>
                <p>{reason.more}</p>
              </details>
            </li>
          ))}
        </ul>
      </div>
      <MachineTimes minutes={catalog.minutes} />
    </section>
  );
}
