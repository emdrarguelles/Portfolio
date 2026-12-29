import Image from "next/image";
import { MessageIcon, PhoneIcon } from "./Icons";
import { ServicesBar } from "./MachineTimes";
import { MESSAGE_OPTIONS_ID } from "./MessageOptions";
import { OutsideLink } from "./OutsideLink";
import { business, callLink } from "@/lib/business";
import type { Catalog } from "@/lib/catalog";
import styles from "./Hero.module.css";

// The brochure's cover: the shop itself on the sky-to-blue fade, with both services and their times along its foot.
export function Hero({ catalog }: { catalog: Catalog }) {
  const { hours, links } = business;

  return (
    <section className={styles.hero}>
      <svg className={styles.waves} viewBox="0 0 1200 600" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 0h760C600 120 420 90 260 210 150 292 90 380 0 400Z" />
        <path d="M0 0h520C400 150 220 130 0 290Z" />
      </svg>
      <div className={`container ${styles.layout}`}>
        <div className={styles.photo}>
          <Image
            src="/shop-inside.jpg"
            alt="Inside The Laundry Butler: stacked washers and dryers along one wall, folding tables and white chairs along the other"
            width={1920}
            height={1081}
            sizes="(min-width: 75rem) 68vw, 100vw" // wider than its box, which crops the photo
            preload
            fetchPriority="high"
            decoding="sync" // drawn together with the words
          />
        </div>
        <div className={styles.words}>
          <h1>Leave the laundry to&nbsp;us, Cebu City</h1>
          <p className={styles.lead}>
            Full-service and self-service laundry at Galleria Residences, right by Robinsons Galleria Cebu. Drop off
            your laundry, or stay and take a seat while it spins.
          </p>
          <div className={styles.actions}>
            <a href={callLink} className="button">
              <PhoneIcon />
              Call {business.phone.shown}
            </a>
            <button type="button" popoverTarget={MESSAGE_OPTIONS_ID} className="button buttonLight">
              <MessageIcon />
              Message us
            </button>
          </div>
          {/* 5.0 on Google in December 2026. No review count: it would go out of date. If the rating ever drops
              below 5.0, take the stars and the number out. */}
          <OutsideLink href={links.googleListing} className={styles.reviews}>
            <span className={styles.stars} aria-hidden="true">
              ★★★★★
            </span>
            <span>
              <strong>Rated 5 stars on Google</strong>
              <span className={styles.read}>Read our reviews</span>
            </span>
          </OutsideLink>
          <p className={styles.open}>
            <strong>Open every day</strong> {hours.shown}
          </p>
        </div>
      </div>
      <ServicesBar catalog={catalog} />
    </section>
  );
}
