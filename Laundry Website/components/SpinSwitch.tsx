"use client";

import { useState } from "react";
import styles from "./About.module.css";

/**
 * The washer's dial. It is a checkbox, so the browser remembers whether it is on, and the styles in About.module.css run
 * the wash. The only thing kept here is which logo is behind the door: they trade places as the washer stops, while the
 * water still covers them.
 */
export function SpinSwitch() {
  const [showsRound, setShowsRound] = useState(false);

  return (
    <label className={styles.power} data-logo={showsRound ? "round" : "butler"}>
      <input
        type="checkbox"
        role="switch"
        className="screenReaderOnly"
        aria-label="Spin the washing machine"
        onChange={(event) => {
          if (!event.target.checked) setShowsRound(!showsRound);
        }}
      />
      <span className={styles.dial} aria-hidden="true" />
      <span className={styles.spin} aria-hidden="true">
        Spin
      </span>
      <span className={styles.stop} aria-hidden="true">
        Stop
      </span>
    </label>
  );
}
