import Image from "next/image";
import { PhoneIcon } from "./Icons";
import { SiteMenu } from "./SiteMenu";
import { business, callLink } from "@/lib/business";
import styles from "./Header.module.css";

export function Header() {
  return (
    <header className={styles.header}>
      <a href="#main" className={styles.skip}>
        Skip to the main content
      </a>
      <div className={`container ${styles.row}`}>
        <a href="#main" className={styles.brand}>
          <Image src="/logo.webp" alt="" width={44} height={48} />
          <span>The Laundry Butler</span>
        </a>
        <SiteMenu />
        <a href={callLink} className={`button ${styles.call}`} aria-label={`Call ${business.phone.shown}`}>
          <PhoneIcon />
          <span>{business.phone.shown}</span>
        </a>
      </div>
    </header>
  );
}
