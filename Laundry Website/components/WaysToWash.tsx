import { PhoneIcon, PinIcon } from "./Icons";
import { OutsideLink } from "./OutsideLink";
import { business, callLink } from "@/lib/business";
import { addOnsPrice, findService, fullServicePrice, peso, type Catalog } from "@/lib/catalog";
import styles from "./WaysToWash.module.css";

// Notes beside the menu board. They explain the choice every customer makes at the counter:
// leave the laundry with the staff, or use the machines.
export function WaysToWash({ catalog }: { catalog: Catalog }) {
  const { minutes, fullServiceHours, cutOffs } = catalog;
  const dropOff = findService(catalog, "drop-off");
  const oneLoad = fullServicePrice(catalog, 1);

  return (
    <div className={styles.ways}>
      <h2>Full service or self-service?</h2>

      <div className={`${styles.note} ${styles.fullService}`}>
        <h3>Full service</h3>
        <p className={styles.price}>{peso(dropOff.price)} once, plus wash and dry</p>
        <p>
          What most customers choose. We wash, dry and fold it for you, usually in {fullServiceHours.usual}, with no
          rush fee.
        </p>
        <p>
          One load is {peso(oneLoad)}, two loads are {peso(fullServicePrice(catalog, 2))}. Bring your own detergent and
          fabcon, or add a sachet of each from us: one load is then {peso(oneLoad + addOnsPrice(catalog))}.
        </p>
      </div>

      <div className={styles.note}>
        <h3>Self-service</h3>
        <p className={styles.price}>No drop-off fee, just wash and dry</p>
        <ol>
          <li>We weigh your clothes and show you the machines.</li>
          <li>Add your own detergent and fabcon, or buy them here.</li>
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
