import Image from "next/image";
import { MessageIcon, PhoneIcon } from "./Icons";
import { ServicesBar } from "./MachineTimes";
import { MESSAGE_OPTIONS_ID } from "./MessageOptions";
import { OutsideLink } from "./OutsideLink";
import { business, callLink } from "@/lib/business";
import type { Catalog } from "@/lib/catalog";
import styles from "./Hero.module.css";

// The brochure's cover: the logo on the sky-to-blue fade, with both services and their times along its foot.
export function Hero({ catalog }: { catalog: Catalog }) {
  const { hours, links } = business;

  return (
    <section className={styles.hero}>
      <svg className={styles.waves} viewBox="0 0 1200 600" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 0h760C600 120 420 90 260 210 150 292 90 380 0 400Z" />
        <path d="M0 0h520C400 150 220 130 0 290Z" />
      </svg>
      <div className={`container ${styles.layout}`}>
        <Image
          className={styles.logo}
          src="/logo.webp"
          alt="The Laundry Butler logo: a butler in a bow tie carrying a tray of folded laundry"
          width={661}
          height={720}
          sizes="(min-width: 48rem) 26rem, 14rem"
          preload
          decoding="sync" // drawn together with the words; without it the logo sometimes appeared late
        />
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
          <dl className={styles.facts}>
            <div>
              <dt>Open every day</dt>
              <dd>{hours.shown}</dd>
            </div>
            <div>
              <dt>Google reviews</dt>
              <dd>
                {/* No rating or count here: Google shows today's, and ours would go out of date */}
                <OutsideLink href={links.googleListing}>See what customers say</OutsideLink>
              </dd>
            </div>
          </dl>
        </div>
      </div>
      <ServicesBar catalog={catalog} />
    </section>
  );
}
