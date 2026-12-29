import Image from "next/image";
import { WashDrum } from "./WashDrum";
import { business } from "@/lib/business";
import styles from "./About.module.css";

// The brochure's About Us panel as the front of a washing machine: the hours on its display, the shop behind its round
// door, and the story on its grey side, with the brochure's curve along the foot. The words are Ed's.
export function About() {
  return (
    <section id="about" className={styles.about}>
      <div className={styles.controls}>
        <span className={styles.drawer} aria-hidden="true" />
        {/* A checkbox, so the browser remembers whether it is on and no script is needed. The styles do the rest. */}
        <label className={styles.power}>
          <input type="checkbox" role="switch" className="screenReaderOnly" aria-label="Spin the washing machine" />
          <span className={styles.dial} aria-hidden="true" />
          <span className={styles.spin} aria-hidden="true">
            Spin
          </span>
          <span className={styles.stop} aria-hidden="true">
            Stop
          </span>
        </label>
        <div className={styles.display}>
          <h2>Operating hours</h2>
          <p>
            {business.hours.days} <strong>{business.hours.shown}</strong>
          </p>
        </div>
      </div>
      <div className={styles.front}>
        <div className={styles.door}>
          <Image
            src="/shop-inside.jpg"
            alt="Inside The Laundry Butler: stacked washers and dryers along one wall, folding tables and white chairs along the other"
            width={1920}
            height={1081}
            sizes="(min-width: 48rem) 80vw, min(150vw, 73vh)" // wider than its box: the door crops a wide photo to a circle
          />
          <WashDrum className={styles.wash} />
        </div>
      </div>
      <div className={styles.story}>
        <h2>About us</h2>
        <p className={styles.lead}>Everyone deserves a butler.</p>
        <p className={styles.idea}>
          <span>That was the idea when we opened in March 2025, and it still is.</span>
        </p>
        <p className={styles.promise}>
          <em>Just leave your laundry with us and we’ll handle the rest.</em>
        </p>
        <p>
          From hotel guests and Galleria residents, to anyone running errands at Robinsons Galleria, and even travelers
          with a suitcase full of clothes, we’ve got you.
        </p>
        <p className={styles.extra}>
          Hand us your laundry and get your day back, or take a seat while it spins. And on the days when even the small
          things feel like too much, we’re here to help.
        </p>
      </div>
    </section>
  );
}
