import { MessengerLogo, ViberLogo, WhatsAppLogo } from "./Icons";
import { OutsideLink } from "./OutsideLink";
import { business } from "@/lib/business";
import styles from "./MessageOptions.module.css";

/** Put this on a button's popoverTarget and the button opens the panel. */
export const MESSAGE_OPTIONS_ID = "message-options";

const { links } = business;

export const messageApps = [
  { name: "Messenger", href: links.messenger, icon: <MessengerLogo /> },
  { name: "WhatsApp", href: links.whatsapp, icon: <WhatsAppLogo /> },
  { name: "Viber", href: links.viber, icon: <ViberLogo /> },
];

// The panel behind every "Message" button. `popover` is built into browsers: opening, closing with Esc or a
// tap outside, and moving the keyboard focus all work without JavaScript of ours.
export function MessageOptions() {
  return (
    <div id={MESSAGE_OPTIONS_ID} popover="auto" role="dialog" aria-labelledby="message-title" className={styles.panel}>
      <h2 id="message-title">Message us on</h2>
      <ul>
        {messageApps.map((app) => (
          <li key={app.name}>
            <OutsideLink href={app.href}>
              {app.icon}
              {app.name}
            </OutsideLink>
          </li>
        ))}
      </ul>
      <p>WhatsApp and Viber: {business.phone.shown}</p>
      <button type="button" popoverTarget={MESSAGE_OPTIONS_ID} popoverTargetAction="hide" className={styles.close}>
        Close
      </button>
    </div>
  );
}
