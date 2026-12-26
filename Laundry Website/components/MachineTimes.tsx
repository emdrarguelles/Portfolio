import { ServiceIcon } from "./Icons";
import type { Catalog } from "@/lib/catalog";
import styles from "./MachineTimes.module.css";

/** One dryer stacked on one washer, like the machines in the shop. The washer's drum turns slowly. */
function Machine() {
  return (
    <svg viewBox="0 0 200 390">
      <rect width="200" height="390" rx="8" fill="#5a5960" />
      <rect x="6" y="6" width="188" height="378" rx="5" fill="#3a393f" />
      {[95, 295].map((y) => (
        <g key={y} transform={`translate(100 ${y})`}>
          <circle r="76" fill="#c9cbd0" />
          <circle r="67" fill="#8d9097" />
          <circle r="61" fill="#3e5a86" />
          <g className={y === 295 ? styles.drum : undefined}>
            <path d="M-58 8C-30-14-8 26 18 6S48 2 58 14A60 60 0 0 1-58 8Z" fill="#a9d8ee" opacity=".55" />
            <path d="M-12-54A56 56 0 0 1 44-34L26-20A34 34 0 0 0-8-34Z" fill="#dff2fb" opacity=".35" />
          </g>
        </g>
      ))}
      <path d="M6 180h188v32H6z" fill="#29282c" />
      <path d="M70 187h60v18H70z" fill="#d9dbdf" />
      <path d="M76 192h22v8H76z" fill="#17181b" />
      <circle cx="158" cy="196" r="6" fill="#69c8ef" />
    </svg>
  );
}

/** A slim navy bar at the foot of the first section: the step from its blue to the grey below.
 *  The shop's Facebook opening line, then both services with their own times. */
export function ServicesBar({ catalog }: { catalog: Catalog }) {
  const { fullServiceHours, minutes } = catalog;

  return (
    <div className={styles.bar}>
      <div className={`container ${styles.barLayout}`}>
        <p className={styles.barTitle}>Laundry day? We’ve got you covered!</p>
        <dl className={styles.times}>
          <div>
            <dt>
              <ServiceIcon id="drop-off" />
              Full service
            </dt>
            <dd>usually {fullServiceHours.usual}</dd>
          </div>
          <div>
            <dt>
              <ServiceIcon id="wash" />
              Self-service
            </dt>
            <dd>about {minutes.wash + minutes.dry} minutes</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

/** The brochure's machine panel, at the foot of Why us. It says self-service, because the reasons above it give
 *  the longer time for drop-off. */
export function MachineTimes({ minutes }: { minutes: Catalog["minutes"] }) {
  return (
    <div className={styles.panel}>
      <div className={`container ${styles.layout}`}>
        <div className={styles.words}>
          <h3>Self-service in about {minutes.wash + minutes.dry} minutes</h3>
          <dl className={styles.times}>
            <div>
              <dt>
                <ServiceIcon id="wash" />
                Washing
              </dt>
              <dd>{minutes.wash} minutes</dd>
            </div>
            <div>
              <dt>
                <ServiceIcon id="dry" />
                Drying
              </dt>
              <dd>{minutes.dry} minutes</dd>
            </div>
          </dl>
        </div>
        {/* A drawing of the shop's five pairs, the extra-large one on the left */}
        <div className={styles.machines} aria-hidden="true">
          <Machine />
          <Machine />
          <Machine />
          <Machine />
          <Machine />
        </div>
      </div>
    </div>
  );
}
