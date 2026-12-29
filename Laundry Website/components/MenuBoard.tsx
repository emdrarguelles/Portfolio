import Image from "next/image";
import { FacebookIcon, HouseIcon, PhoneIcon, ServiceIcon } from "./Icons";
import { OutsideLink } from "./OutsideLink";
import { Swaying } from "./Swaying";
import { business, callLink } from "@/lib/business";
import { peso, type Catalog } from "@/lib/catalog";
import styles from "./MenuBoard.module.css";

/** The washer and basket drawn faintly at the foot of the menu's blue panel. */
function WasherDrawing() {
  return (
    <svg className={styles.washer} viewBox="0 0 400 340" fill="none" strokeWidth="10" aria-hidden="true">
      <rect x="8" y="8" width="270" height="306" rx="22" />
      <path d="M8 76h270M28 314v20h232v-20" />
      <rect x="32" y="28" width="74" height="28" rx="4" />
      <circle cx="138" cy="42" r="13" />
      <circle cx="182" cy="42" r="13" />
      <path d="M212 42h16M244 42h14" strokeLinecap="round" />
      <circle cx="143" cy="194" r="86" />
      <circle cx="143" cy="194" r="65" />
      <path d="M80 212c42-24 74 22 126-6" />
      <path d="M296 238h84M300 204h72a12 12 0 0 1 0 34M300 204a12 12 0 0 0 0 34M286 260h108l-12 74h-84Z" />
      <path d="M322 262l6 70M358 262l-6 70M292 298h96" strokeWidth="7" />
    </svg>
  );
}

// The shop's menu, printed on sintra board (thick white foam PVC): prices on white, contacts on blue.
// It is real text on a drawn panel, not a picture, so the prices come from the catalog and Google can read them.
export function MenuBoard({ catalog }: { catalog: Catalog }) {
  const { services, addOns, maxKilosPerLoad, perKilo } = catalog;
  const { phone, links, address } = business;

  return (
    <Swaying className={styles.board}>
      <div className={styles.prices}>
        <h2>Laundry services</h2>
        <ul className={styles.services}>
          {services.map((service) => (
            <li key={service.id}>
              <ServiceIcon id={service.id} />
              <div>
                <p className={styles.line}>
                  <strong>{service.name}</strong>
                  <span className={styles.dots} />
                  <span className={styles.price}>
                    {peso(service.price)}
                    {service.per === "drop-off" ? " once" : ` per ${service.per}`}
                  </span>
                </p>
                <p>{service.note}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className={styles.addOns}>
          <h3>Add-ons, per sachet</h3>
          <ul>
            {addOns.map((item) => (
              <li key={item.id}>
                <span>{peso(item.pricePerSachet)}</span> {item.name}
              </li>
            ))}
          </ul>
        </div>
        <div className={styles.perKilo}>
          <h3>With a full {maxKilosPerLoad} kg load</h3>
          <dl>
            <div>
              <dt>Wash</dt>
              <dd>{peso(perKilo.wash)} per kg</dd>
            </div>
            <div>
              <dt>Dry</dt>
              <dd>{peso(perKilo.dry)} per kg</dd>
            </div>
            <div className={styles.total}>
              <dt>Wash and dry</dt>
              <dd>{peso(perKilo.washAndDry)} per kg</dd>
            </div>
          </dl>
          {/* The per-kilo figure is easy to mistake for the price, so this line must stay with it. The questions explain it in full. */}
          <p>Priced per load, not per kilo.</p>
        </div>
      </div>

      <div className={styles.contacts}>
        <Image
          src="/logo.webp"
          alt=""
          width={658}
          height={720}
          sizes="(min-width: 48rem) 14rem, min(45.5vw, 14rem)" // on phones the same as at the top, so nothing more loads
          className={styles.logo}
        />
        <ul>
          <li>
            <a href={callLink}>
              <span className={styles.circle}>
                <PhoneIcon />
              </span>
              {phone.shown}
            </a>
          </li>
          <li>
            <OutsideLink href={links.facebook}>
              <span className={styles.circle}>
                <FacebookIcon />
              </span>
              <span>
                @thelaundry
                <wbr />
                butlerinc
              </span>
            </OutsideLink>
          </li>
          <li>
            <OutsideLink href={links.directions}>
              <span className={styles.circle}>
                <HouseIcon />
              </span>
              {address.street}, {address.city}
            </OutsideLink>
          </li>
        </ul>
        <WasherDrawing />
      </div>
    </Swaying>
  );
}
