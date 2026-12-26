import Image from "next/image";
import { business } from "@/lib/business";
import styles from "./About.module.css";

// The brochure's About Us panel: the shop photo, the story and the hours, with its curve along the foot.
// The story is new: the butler idea from the company profile, the last lines from the shop's own posts.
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
          <p>
            That was the idea when we opened in March 2025, on the ground floor of Galleria Residences Cebu. Ours takes
            care of the laundry, for the neighbors upstairs, anyone running errands at Robinsons Galleria, and travelers
            with a suitcase full of worn clothes.
          </p>
          <p>
            Take a seat while your load spins, or hand us the bag and get your day back. And when even the easy things
            feel hard, that’s okay. We’re here to help.
          </p>
        </div>
        <div className={styles.hours}>
          <h3>Opening hours</h3>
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
