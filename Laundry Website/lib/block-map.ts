// Where things are on public/map/block.webp, in the picture's own pixels (one tile is 16). scripts/make-map.mjs draws
// it, so a building that moves there must move here too.

export const mapSize = { width: 944, height: 480 };

export type Point = { x: number; y: number };

/** A corner on the way. `inside`: the customer goes through a building to get there, so we don’t see them. */
export type Step = Point & { inside?: boolean };

type Spot = {
  /** The building a visitor taps, with its label in the middle */
  box: Point & { width: number; height: number };
  /** Where the label goes when the middle doesn’t suit it */
  label?: Point;
  /** The way there from the shop's door, corner by corner. The points are where the feet go. */
  path: Step[];
};

/** The pavement along Osmeña Boulevard, in front of every shop */
const pavement = 394;

/** Where the customer waits: beside our door */
export const shopDoor: Point = { x: 535, y: pavement };

/** The mall's doors. The way to the hotel goes through them. */
const mallDoors: Step[] = [
  { x: 716, y: pavement },
  { x: 716, y: 378 },
];

export const spots: Record<"water" | "store" | "mall" | "hotel" | "gas", Spot> = {
  water: {
    box: { x: 381, y: 298, width: 53, height: 70 },
    path: [
      { x: 407, y: pavement },
      { x: 407, y: 384 },
    ],
  },
  store: {
    box: { x: 301, y: 298, width: 81, height: 70 },
    path: [
      { x: 341, y: pavement },
      { x: 341, y: 384 },
    ],
  },
  mall: { box: { x: 576, y: 190, width: 280, height: 178 }, path: mallDoors },
  hotel: {
    box: { x: 622, y: 40, width: 188, height: 142 },
    path: [...mallDoors, { x: 716, y: 188, inside: true }],
  },
  gas: {
    box: { x: 3, y: 236, width: 217, height: 142 },
    label: { x: 66, y: 305 },
    path: [
      { x: 64, y: pavement },
      { x: 64, y: 382 },
    ],
  },
};

export type SpotId = keyof typeof spots;

/** Where "You are here" goes: under our shop */
export const youAreHere: Point = { x: 505, y: 412 };

/** Names that are only there to find your way */
export const signs = [
  { text: "Tower 1", x: 341, y: 86 },
  { text: "Tower 2", x: 445, y: 128 },
  { text: "Tower 3", x: 532, y: 170 },
];

export const streets = [
  { text: "Osmeña Blvd", x: 632, y: 424 },
  { text: "Benedicto Ave", x: 564, y: 24 },
  { text: "Industry St", x: 248, y: 256, upright: true },
  { text: "Gen. Maxilom Ave", x: 888, y: 160, upright: true },
];
