import { PhoneIcon, PinIcon } from "./Icons";
import { OutsideLink } from "./OutsideLink";
import { business, callLink } from "@/lib/business";
import { addOnsPrice, findService, loadPrice, peso, type Catalog } from "@/lib/catalog";
import styles from "./WaysToWash.module.css";

// Notes beside the menu board. They explain the choice every customer makes at the counter:
// leave the laundry with the staff, or use the machines.
export function WaysToWash({ catalog }: { catalog: Catalog }) {
  const { minutes, fullServiceHours, cutOffs } = catalog;
  const dropOff = findService(catalog, "drop-off");
  const selfService = loadPrice(catalog);
  const fullService = selfService + dropOff.price;
  const addOns = addOnsPrice(catalog);

  return (
    <div className={styles.ways}>
      <h2>Full service or self-service?</h2>

      <div className={`${styles.note} ${styles.fullService}`}>
        <h3>Full service</h3>
        <p className={styles.price}>{peso(dropOff.price)} once, plus wash and dry. Folding included.</p>
        <p>
          What most customers choose. We wash, dry, and fold it for you in {fullServiceHours.usual}, with no rush fee.
        </p>
        <p>
          One load is <strong>{peso(fullService + addOns)}</strong> with our detergent and fabcon. You can always use
          your own, and it’s {peso(fullService)}.
        </p>
      </div>

      <div className={styles.note}>
        <h3>Self-service</h3>
        <p className={styles.price}>No drop-off fee, just wash and dry</p>
        <p>
          One load is <strong>{peso(selfService + addOns)}</strong> with our detergent and fabcon, or{" "}
          {peso(selfService)} with your own.
        </p>
        <ol>
          <li>We weigh your clothes and show you the machines.</li>
          <li>Add detergent and fabcon, ours or your own.</li>
          <li>
            Wash for {minutes.wash} minutes, then dry for {minutes.dry}.
          </li>
          <li>Fold your clothes and take them home.</li>
        </ol>
        <p>Start by {cutOffs.selfService} so you can finish before we close.</p>
      </div>

      <div className={styles.actions}>
        <OutsideLink href={business.links.directions} className="button">
          <PinIcon />
          Get directions
        </OutsideLink>
        <a href={callLink} className="button buttonLight">
          <PhoneIcon />
          Call us
        </a>
      </div>
    </div>
  );
}
