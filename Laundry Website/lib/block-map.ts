// Where things are on public/map/block.webp, in the picture's own pixels (one tile is 16). scripts/make-map.mjs draws
// it, so a building that moves there must move here too.

export const mapSize = { width: 944, height: 480 };

export type Point = { x: number; y: number };

/** A corner on the way. `inside`: the customer goes there behind the front of the department store. */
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

/** Our own shop. A click on it sends the customer back inside. */
export const shop = { x: 433, y: 298, width: 143, height: 70 };

/** Where the customer starts: just inside our doors, out of sight */
export const shopDoor: Point = { x: 505, y: 365 };

/** Over the head of the owner, who stands beside our doors: where "Welcome back!" comes from */
export const greeting: Point = { x: 475, y: 349 };

/** The first step outside */
export const doorstep: Point = { x: 505, y: pavement };

/** In front of the department store's doors. The way to the hotel goes through them. */
const storeDoors: Step[] = [
  { x: 716, y: pavement },
  { x: 716, y: 378 },
];

/** Doors that slide open when the customer is this close to the threshold. The pavement is just out of reach. */
export const doors = [
  { picture: "/map/doors-shop.webp", box: { x: 482, y: 325, width: 45, height: 41 }, threshold: shopDoor, reach: 26 },
  {
    picture: "/map/doors-store.webp",
    box: { x: 698, y: 299, width: 36, height: 67 },
    threshold: { x: 716, y: 364 },
    reach: 26,
  },
  {
    picture: "/map/doors-hotel.webp",
    box: { x: 701, y: 147, width: 30, height: 30 },
    threshold: { x: 716, y: 178 },
    reach: 16,
  },
];

/** The part of the department store that the customer passes behind on the way up to the hotel */
export const hall = { x: 674, y: 190, width: 84, height: 178 };

export const spots: Record<"water" | "store" | "mall" | "hotel" | "gas", Spot> = {
  water: {
    box: { x: 374, y: 298, width: 60, height: 70 },
    label: { x: 404, y: 312 },
    path: [
      { x: 423, y: pavement },
      { x: 423, y: 384 },
    ],
  },
  store: {
    box: { x: 280, y: 298, width: 84, height: 70 },
    label: { x: 322, y: 312 },
    path: [
      { x: 322, y: pavement },
      { x: 322, y: 384 },
    ],
  },
  mall: { box: { x: 576, y: 190, width: 280, height: 178 }, path: storeDoors },
  hotel: {
    box: { x: 622, y: 40, width: 188, height: 142 },
    path: [...storeDoors, { x: 716, y: 364 }, { x: 716, y: 186, inside: true }],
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
  { text: "Osmeña Blvd", x: 658, y: 424 },
  { text: "Benedicto Ave", x: 564, y: 24 },
  { text: "Industry St", x: 248, y: 256, upright: true },
  { text: "Gen. Maxilom Ave", x: 888, y: 160, upright: true },
];
