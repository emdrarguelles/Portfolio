import Image from "next/image";
import { FacebookIcon, MessageIcon, PhoneIcon, PinIcon } from "./Icons";
import { messageApps } from "./MessageOptions";
import { OutsideLink } from "./OutsideLink";
import { business, callLink } from "@/lib/business";
import styles from "./Contact.module.css";

// The brochure's grey contact panel, with the shop's door so people know what to look for. Its QR code is not here: on a phone, a tap does the same job.
export function Contact() {
  const { address, phone, links, hours } = business;

  return (
    <section id="contact" className={styles.section}>
      <div className={`container ${styles.layout}`}>
        <h2>Visit or contact us</h2>
        <figure className={styles.door}>
          <Image
            src="/shop-front.jpg"
            alt="The shop’s glass doors with a big blue Laundry Butler logo on them, and the round sign above"
            width={376}
            height={670}
            sizes="19rem"
          />
          <figcaption>Look for the butler on the door.</figcaption>
        </figure>
        <ul className={styles.ways}>
          <li>
            <span className={styles.icon}>
              <PhoneIcon />
            </span>
            <h3>Call</h3>
            <p>Daily, {hours.shown}</p>
            <a href={callLink} className={styles.action}>
              {phone.shown}
            </a>
          </li>
          <li>
            <span className={styles.icon}>
              <MessageIcon />
            </span>
            <h3>Message</h3>
            <p className={styles.extra}>
              WhatsApp and Viber: <span className={styles.number}>{phone.shown}</span>
            </p>
            <div className={`${styles.apps} ${styles.action}`}>
              {messageApps.map((app) => (
                <OutsideLink key={app.name} href={app.href} title={app.name}>
                  {app.icon}
                  <span className="screenReaderOnly">{app.name}</span>
                </OutsideLink>
              ))}
            </div>
          </li>
          <li>
            <span className={styles.icon}>
              <FacebookIcon />
            </span>
            <h3>Follow</h3>
            <p className={styles.extra}>Photos and posts from the shop.</p>
            <OutsideLink href={links.facebook} className={styles.action}>
              See us on Facebook
            </OutsideLink>
          </li>
          <li>
            <span className={styles.icon}>
              <PinIcon />
            </span>
            <h3>Visit</h3>
            <address>
              {address.street}, {address.city}, {address.postalCode} {address.region}
            </address>
            <OutsideLink href={links.directions} className={styles.action}>
              Get directions
            </OutsideLink>
            <OutsideLink href={links.googleListing} className={styles.extra}>
              Read our Google reviews
            </OutsideLink>
          </li>
        </ul>
      </div>
    </section>
  );
}
