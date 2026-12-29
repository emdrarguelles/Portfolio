import layouts from "./map-layouts.json";

// Where things are on the block, in pixels (one tile is 16), as scripts/make-map.mjs first draws it. A building that
// moves there must move here too. The two maps at the end are made from these numbers.

const mapSize = { width: 944, height: 480 };

export type Point = { x: number; y: number };
type Box = Point & { width: number; height: number };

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
const shop = { x: 433, y: 298, width: 143, height: 70 };

/** Where the customer starts: just inside our doors, out of sight */
const shopDoor: Point = { x: 505, y: 365 };

/** Over the head of the owner, who stands beside our doors: where "Welcome back!" comes from */
const greeting: Point = { x: 475, y: 349 };

/** The first step outside */
const doorstep: Point = { x: 505, y: pavement };

/** In front of the department store's doors. The way to the hotel goes through them. */
const storeDoors: Step[] = [
  { x: 716, y: pavement },
  { x: 716, y: 378 },
];

/** Doors that slide open when the customer is this close to the threshold. The pavement is just out of reach. */
const doors = [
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
const hall = { x: 674, y: 190, width: 84, height: 178 };

const spots: Record<"water" | "store" | "mall" | "hotel" | "gas", Spot> = {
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
    label: { x: 716, y: 111 },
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
const youAreHere: Point = { x: 505, y: 412 };

/** Names that are only there to find your way */
const signs = [
  { text: "Tower 1", x: 341, y: 86 },
  { text: "Tower 2", x: 445, y: 128 },
  { text: "Tower 3", x: 532, y: 170 },
];

const streets = [
  { text: "Osmeña Blvd", x: 658, y: 424 },
  { text: "Benedicto Ave", x: 564, y: 24 },
  { text: "Industry St", x: 248, y: 256, upright: true },
  { text: "Gen. Maxilom Ave", x: 888, y: 160, upright: true },
];

export type BlockMap = {
  size: { width: number; height: number };
  picture: string;
  /** What stands in front of the buildings */
  front: string;
  shop: Box;
  shopDoor: Point;
  greeting: Point;
  doorstep: Point;
  doors: { picture: string; box: Box; threshold: Point; reach: number }[];
  hall: Box;
  spots: Record<SpotId, Spot>;
  youAreHere: Point;
  signs: (Point & { text: string })[];
  streets: (Point & { text: string; upright?: boolean })[];
};

// lib/map-layouts.json says how much taller the buildings are on each map, and which strips are left out.
// scripts/make-map.mjs draws the pictures from the same file.
type Layout = { width: number; cuts: number[][]; taller: number; below?: number };

function layOut({ width, cuts, taller, below = 0 }: Layout): Omit<BlockMap, "picture" | "front"> {
  const cutBefore = (x: number) =>
    cuts.reduce((total, [from, to]) => total + Math.min(Math.max(x - from, 0), to - from), 0);
  const movePoint = <T extends Point>(point: T): T => ({
    ...point,
    x: point.x - cutBefore(point.x),
    y: point.y < layouts.tallerBelow ? point.y : point.y + taller,
  });
  const moveBox = (box: Box): Box => {
    const from = movePoint(box);
    const to = movePoint({ x: box.x + box.width, y: box.y + box.height });
    return { ...from, width: to.x - from.x, height: to.y - from.y };
  };
  const moveSpot = ({ box, label, path }: Spot): Spot => ({
    box: moveBox(box),
    label: label && movePoint(label),
    path: path.map(movePoint),
  });

  return {
    size: { width: width - cutBefore(width), height: mapSize.height + taller + below },
    shop: moveBox(shop),
    shopDoor: movePoint(shopDoor),
    greeting: movePoint(greeting),
    doorstep: movePoint(doorstep),
    doors: doors.map((door) => ({ ...door, box: moveBox(door.box), threshold: movePoint(door.threshold) })),
    hall: moveBox(hall),
    spots: {
      water: moveSpot(spots.water),
      store: moveSpot(spots.store),
      mall: moveSpot(spots.mall),
      hotel: moveSpot(spots.hotel),
      gas: moveSpot(spots.gas),
    },
    youAreHere: movePoint(youAreHere),
    signs: signs.map((sign) => ({ ...sign, x: sign.x - cutBefore(sign.x) })), // the tops of the towers stay put
    streets: streets.map(movePoint),
  };
}

/** Laptops and tablets */
export const wideMap: BlockMap = {
  ...layOut(layouts.wide),
  // "?v=2" makes browsers that saved the older picture get this one
  picture: "/map/block.webp?v=2",
  front: "/map/front.webp?v=2",
};

/** Phones: zoomed in on the shops, with the buildings closer together, so the whole block still shows at once. From the shortest map to the tallest. */
export const phoneMaps: BlockMap[] = layouts.phone.heights.map((height, i) => {
  const phone = layOut({ ...layouts.phone, ...height });
  return {
    ...phone,
    picture: `/map/block-phone-${i}.webp`,
    front: `/map/front-phone-${i}.webp`,
    spots: {
      ...phone.spots,
      store: { ...phone.spots.store, label: { x: 171, y: 312 + height.taller } },
      gas: { ...phone.spots.gas, label: { x: 59, y: 305 + height.taller } },
    },
    signs: phone.signs.map((sign) => (sign.text === "Tower 1" ? { ...sign, x: 192 } : sign)),
    streets: [
      { text: "Osmeña Blvd", x: 468, y: 424 + height.taller },
      { text: "Benedicto Ave", x: 340, y: 24 },
      { text: "Industry St", x: 121, y: 142 + height.taller, upright: true },
    ],
  };
});
