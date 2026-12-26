import styles from "./WashDrum.module.css";

/** Suds along the foot of the door: how far across, how far down, and how big, in the drawing's own 200 by 200 units */
const SUDS = [
  [12, 138, 15],
  [36, 130, 19],
  [62, 137, 16],
  [88, 129, 20],
  [116, 136, 17],
  [142, 129, 20],
  [168, 136, 17],
  [190, 131, 16],
  [4, 162, 20],
  [30, 158, 22],
  [60, 163, 22],
  [90, 157, 23],
  [122, 163, 22],
  [152, 157, 23],
  [182, 162, 21],
];

/** Loose bubbles that float up: across, and how big */
const BUBBLES = [
  [52, 6],
  [98, 4],
  [140, 7],
];

/** The turning water: parts of circles, as [how far from the middle, share of the circle drawn, where it starts] */
const LINES = [
  [84, 0.3, 0],
  [84, 0.22, 190],
  [66, 0.34, 80],
  [66, 0.2, 260],
  [48, 0.38, 170],
  [30, 0.45, 320],
];

/**
 * A running washer seen through its round door, kept gentle on purpose: large moving shapes made people dizzy. Only a
 * few pale lines turn, slowly, and the suds hardly move.
 */
export function WashDrum({ className }: { className: string }) {
  return (
    <svg className={`${styles.drum} ${className}`} viewBox="0 0 200 200" aria-hidden="true">
      <rect width="200" height="200" fill="#7cc9ec" />
      <g className={styles.lines}>
        {LINES.map(([radius, share, start]) => (
          <circle
            key={`${radius} ${start}`}
            cx="100"
            cy="100"
            r={radius}
            pathLength="1"
            strokeDasharray={`${share} 1`}
            transform={`rotate(${start} 100 100)`}
          />
        ))}
      </g>
      {BUBBLES.map(([x, r], index) => (
        <g key={x} className={styles.bubble} style={{ animationDelay: `${index * -3}s` }}>
          <circle cx={x} cy="125" r={r} fill="#fff" fillOpacity="0.4" stroke="#fff" strokeWidth="1.2" />
        </g>
      ))}
      <g className={styles.suds}>
        <rect x="-10" y="150" width="220" height="60" fill="#fff" />
        {SUDS.map(([x, y, r]) => (
          <circle key={x} cx={x} cy={y} r={r} fill="#fff" stroke="#d3ecf8" strokeWidth="1.5" />
        ))}
      </g>
    </svg>
  );
}
