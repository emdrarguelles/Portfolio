import Image from "next/image";
import { SpinSwitch } from "./SpinSwitch";
import { WashDrum } from "./WashDrum";
import { business } from "@/lib/business";
import styles from "./About.module.css";

// The brochure's About Us panel as the front of a washing machine: the hours on its display, the butler behind its round
// door, and the story on its grey side, with the brochure's curve along the foot. The words are Ed's.
export function About() {
  return (
    <section id="about" className={styles.about}>
      <div className={styles.controls}>
        <span className={styles.drawer} aria-hidden="true" />
        <SpinSwitch />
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
            src="/logo.webp"
            alt="The Laundry Butler logo: a butler in a bow tie carrying a tray of folded laundry"
            width={658}
            height={720}
            sizes="(min-width: 48rem) 28rem, min(80vw, 38vh)"
          />
          {/* The other logo, there after every second spin. Not downloaded until the first spin starts. */}
          <Image
            src="/logo-round.webp"
            alt="The Laundry Butler round logo: the name in white inside a dark bubble"
            width={1080}
            height={1080}
            sizes="(min-width: 48rem) 28rem, min(80vw, 38vh)"
            className={styles.round}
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
