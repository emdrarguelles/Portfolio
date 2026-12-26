import Image from "next/image";
import { business } from "@/lib/business";
import styles from "./About.module.css";

// The brochure's About Us panel: the shop photo, the story and the hours, with its curve along the foot.
// The words are Ed's: the butler idea from the company profile, the last lines from the shop's own posts.
export function About() {
  return (
    <section id="about" className={styles.about}>
      <Image
        className={styles.photo}
        src="/shop-inside.jpg"
        alt="Inside The Laundry Butler: stacked washers and dryers along one wall, folding tables and white chairs along the other"
        width={1920}
        height={1081}
        sizes="(min-width: 48rem) 90vw, 180vw" // wider than its box: the box crops a wide photo to about a square
      />
      <div className={styles.panel}>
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
            From hotel guests and Galleria residents, to anyone running errands at Robinsons Galleria, and even
            travelers with a suitcase full of clothes, we’ve got you.
          </p>
          <p>
            Hand us your laundry and get your day back, or take a seat while it spins. And on the days when even the
            small things feel like too much, we’re here to help.
          </p>
        </div>
        <div className={styles.hours}>
          <h3>Operating hours</h3>
          <p>
            {business.hours.days}
            <br />
            {business.hours.shown}
          </p>
        </div>
      </div>
    </section>
  );
}
