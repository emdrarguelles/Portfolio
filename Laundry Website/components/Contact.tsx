import { FacebookIcon, MessageIcon, PhoneIcon, PinIcon } from "./Icons";
import { messageApps } from "./MessageOptions";
import { OutsideLink } from "./OutsideLink";
import { business, callLink } from "@/lib/business";
import styles from "./Contact.module.css";

// The brochure's grey contact panel, with Google's map of the shop. Its QR code is not here: on a phone, a tap does the
// same job.
export function Contact() {
  const { address, phone, links, hours } = business;

  return (
    <section id="contact" className={styles.section}>
      <div className={`container ${styles.layout}`}>
        <h2>Visit or contact us</h2>
        <iframe
          className={styles.map}
          src={links.map}
          title={`Map: ${business.name} at Galleria Residences, Cebu City`}
          loading="lazy"
        />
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
            {/* Short: the map is above, and the footer has the full address */}
            <address>{address.building}</address>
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
