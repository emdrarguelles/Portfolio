import { Fragment } from "react";
import Image from "next/image";
import { business } from "@/lib/business";
import styles from "./Footer.module.css";

// A sign-off, not a second contact section: that one is right above.
export function Footer() {
  const { name, address } = business;
  const year = new Date().getFullYear(); // read when the site is built, so each new release shows the current year

  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.layout}`}>
        <Image src="/logo.webp" alt="" width={661} height={720} sizes="5rem" className={styles.logo} />
        <div>
          <p className={styles.motto}>Everyone deserves a butler.</p>
          <p className={styles.copyright}>
            © {year} {name}
          </p>
        </div>
        <address className={styles.shop}>
          {/* Lines break only after a comma, never between "Tower" and "1" */}
          {address.street.split(", ").map((part, i) => (
            <Fragment key={part}>
              {i > 0 && ", "}
              <span className={styles.part}>{part}</span>
            </Fragment>
          ))}
          <br />
          {address.city}, {address.postalCode} {address.region}, Philippines
        </address>
      </div>
    </footer>
  );
}
