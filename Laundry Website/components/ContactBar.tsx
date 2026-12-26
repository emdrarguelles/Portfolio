import { MessageIcon, PhoneIcon, PinIcon } from "./Icons";
import { MESSAGE_OPTIONS_ID } from "./MessageOptions";
import { OutsideLink } from "./OutsideLink";
import { business, callLink } from "@/lib/business";
import styles from "./ContactBar.module.css";

// Phones only: the three things a visitor most likely wants, always within reach of a thumb.
export function ContactBar() {
  return (
    <nav className={styles.bar} aria-label="Contact">
      <a href={callLink}>
        <PhoneIcon />
        Call
      </a>
      <button type="button" popoverTarget={MESSAGE_OPTIONS_ID}>
        <MessageIcon />
        Message
      </button>
      <OutsideLink href={business.links.directions}>
        <PinIcon />
        Directions
      </OutsideLink>
    </nav>
  );
}
