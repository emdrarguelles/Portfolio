// `npm run map`: draws the map of the block from the sprites in assets/map, into public/map.
// Run it after changing a building here. The places a visitor can tap are in lib/block-map.ts: move both together.
// Everything is measured in the sprites' own pixels, and most of it in tiles of 16. sharp comes with Next.js.
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const site = path.join(import.meta.dirname, "..");
const TILE = 16;
const COLUMNS = 59;
const ROWS = 30;
const SCALE = 3; // saved three times larger, so the pixels stay sharp on any screen

const blank = (width, height) => ({ width, height, data: Buffer.alloc(width * height * 4) });

async function load(name) {
  const file = sharp(path.join(site, "assets/map", name))
    .ensureAlpha()
    .raw();
  const { data, info } = await file.toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

/** Our own block starts this far from the left edge of the map: the gas station and Industry Street come before it. */
const OUR_BLOCK = 9 * TILE;

let start = 0;
/** From here on, the left edge of the wide pictures is counted from this pixel */
const startAt = (x) => (start = x);

/** Copies part of a picture onto another one, and leaves out what falls outside it */
function draw(to, from, left, top, part = { x: 0, y: 0, width: from.width, height: from.height }) {
  for (let y = 0; y < part.height; y++) {
    for (let x = 0; x < part.width; x++) {
      const toX = Math.round(left) + x + (to.wide ? start : 0);
      const toY = Math.round(top) + y;
      if (toX < 0 || toY < 0 || toX >= to.width || toY >= to.height) continue;
      const source = ((part.y + y) * from.width + part.x + x) * 4;
      const target = (toY * to.width + toX) * 4;
      const alpha = from.data[source + 3] / 255;
      if (alpha === 0) continue;
      if (to.data[target + 3] === 0) {
        from.data.copy(to.data, target, source, source + 4); // nothing under it yet, so keep it see-through
        continue;
      }
      for (let i = 0; i < 3; i++) {
        to.data[target + i] = Math.round(from.data[source + i] * alpha + to.data[target + i] * (1 - alpha));
      }
      to.data[target + 3] = 255;
    }
  }
}

/** Saves a picture. `details` are drawn on the enlarged copy, so small things such as a logo keep their detail. */
async function save(picture, name, details = [], words = null) {
  const { data, width, height } = picture;
  const file = path.join(site, "public/map", name);
  const layers = await Promise.all(
    details.map(async (item) => ({
      input: await sharp(path.join(site, "assets/map", item.name))
        .resize({ width: item.width * SCALE })
        .toBuffer(),
      left: (item.x + OUR_BLOCK) * SCALE,
      top: item.y * SCALE,
    })),
  );
  const large = await sharp(data, { raw: { width, height, channels: 4 } })
    .resize(width * SCALE, height * SCALE, { kernel: "nearest" })
    .png()
    .toBuffer();
  if (words) layers.push({ input: Buffer.from(words.svg), left: (words.x + OUR_BLOCK) * SCALE, top: words.y * SCALE });
  const { size } = await sharp(large).composite(layers).webp({ lossless: true }).toFile(file);
  console.log(name, `${Math.round(size / 1024)} KB`);
}

const [tiles, street, customers, owner] = await Promise.all(
  ["city-tiles", "street", "customers", "shop-owner"].map((name) => load(`${name}.png`)),
);
const map = { ...blank(COLUMNS * TILE, ROWS * TILE), wide: true };
/** What stands in front of the buildings: a picture of its own, so the outline of a picked place goes behind it */
const front = { ...blank(COLUMNS * TILE, ROWS * TILE), wide: true };
let canvas = map;
/** From here on, `tile` and `fill` draw on this picture */
const drawOn = (picture) => (canvas = picture);

/** One tile of the city sheet, by its column and row there. The place on the map is in tiles too. */
const tile = (column, row, x, y) =>
  draw(canvas, tiles, x * TILE, y * TILE, { x: column * TILE, y: row * TILE, width: TILE, height: TILE });

/** A plain rectangle, in pixels */
function fill(x, y, width, height, color) {
  const box = blank(width, height);
  const rgb = color.match(/\w\w/g).map((part) => parseInt(part, 16));
  for (let i = 0; i < box.data.length; i += 4) box.data.set([...rgb, 255], i);
  draw(canvas, box, x, y);
}

const third = (i, length) => (i === 0 ? 0 : i === length - 1 ? 2 : 1);

/** An area with edges, stretched from a square of 3 by 3 tiles */
function area(column, row, x, y, width, height) {
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) tile(column + third(i, width), row + third(j, height), x + i, y + j);
  }
}

/** A street tree in a stone box, like the ones outside our shop */
function tree(x, ground) {
  fill(x + 10, ground - 18, 3, 14, "6b4a35");
  for (const [left, up, width, height] of [
    [6, 36, 11, 8],
    [1, 31, 21, 9],
    [3, 24, 17, 5],
  ]) {
    fill(x + left, ground - up, width, height, "2f6b3c");
    fill(x + left + 1, ground - up, width - 3, height - 2, "3f8a4c");
  }
  for (const [left, up] of [
    [8, 34],
    [4, 29],
    [14, 28],
    [9, 24],
  ]) {
    fill(x + left, ground - up, 4, 3, "62ad63");
  }
  fill(x + 4, ground - 6, 15, 6, "29282c");
  fill(x + 5, ground - 5, 13, 4, "8a8c94");
}

/** A neighbor: a plain gray block seen from above, with a strip of its front wall. Only our own shop stands out. */
function block(x, y, width, height, front = 0) {
  fill(x, y, width, height, "5c6078");
  fill(x + 1, y + 1, width - 2, height - 2, "d3d5de");
  fill(x + 3, y + 3, width - 6, height - front - 6, "bcbfcb");
  if (front === 0) return;
  fill(x, y + height - front - 1, width, front + 1, "5c6078");
  fill(x + 1, y + height - front, width - 2, front - 1, "9498a9");
}

const INK = "29282c";

/** A box with a dark outline */
function box(x, y, width, height, color) {
  fill(x, y, width, height, INK);
  fill(x + 1, y + 1, width - 2, height - 2, color);
}

/** Glass in a dark frame, with the long slanted shine that our own shop's windows have */
function glass(x, y, width, height, panes = 1) {
  box(x, y, width, height, "5f9dbd");
  const pane = (width - 1) / panes;
  for (let i = 0; i < panes; i++) {
    const left = Math.round(x + i * pane);
    const right = Math.round(x + (i + 1) * pane);
    for (let j = 2; j < height - 2; j++) {
      const slant = left + Math.round((right - left) * 0.85) - Math.floor(j / 2);
      for (const [offset, size, color] of [
        [0, 4, "86bcd6"],
        [-7, 2, "78b1cd"],
      ]) {
        const from = Math.max(left + 1, slant + offset);
        const to = Math.min(right, slant + offset + size);
        if (to > from) fill(from, y + j, to - from, 1, color);
      }
    }
    fill(left, y, 1, height, INK);
  }
}

/** A striped awning with a scalloped edge */
function stripes(x, y, width, color) {
  fill(x - 1, y - 1, width + 2, 11, INK);
  for (let i = 0; i < width; i += 6) {
    const stripe = (i / 6) % 2 ? "fff8ea" : color;
    fill(x + i, y, Math.min(6, width - i), 9, stripe);
    fill(x + i + 1, y + 9, Math.min(4, width - i - 1), 2, stripe);
  }
  fill(x, y, width, 2, "ffffff");
}

function planter(x, y, width) {
  for (let i = 0; i < width; i += 5) {
    fill(x + i, y - 5 - (i % 2), 5, 6, "24806f");
    fill(x + i + 1, y - 5 - (i % 2), 3, 3, "3fd0a8");
  }
  box(x - 1, y, width + 2, 6, "c48a55");
}

/** One of the Galleria Residences towers: floors of windows over white balconies, some with an orange curtain */
function tower(x, top, width, ground, wallColor, stepped = false) {
  box(x, top, width, ground - top, wallColor);
  for (let floor = 0, y = top + 10; y < ground - 4; floor++, y += 10) {
    for (let i = 0, left = x + 6; left + 10 < x + width - 2; i++, left += 14) {
      fill(left, y, 10, 4, "2b303c");
      fill(left, y + 4, 10, 2, "d5d8df");
      if ((i * 3 + (floor % 4 === 1 ? 1 : 0)) % 7 === 3) fill(left + 8, y, 2, 6, "e0813c");
    }
  }
  // The top: a pale rim, and a smaller block set into it
  box(x + (stepped ? 4 : -3), top - 6, width - (stepped ? 8 : -6), 8, "b9bdc9");
  if (stepped) fill(x + 9, top - 3, width - 18, 6, wallColor);
}

// Roads first, then the pavements on them
for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLUMNS; x++) tile(9, 17, x, y);
area(8, 0, 0, 3, 14, 22);
area(8, 0, 17, 3, 37, 22);
area(8, 0, 57, 3, 5, 22);
area(8, 0, 0, 28, COLUMNS, 4);
for (let x = 0; x < COLUMNS; x += 2) {
  if ((x > 12 && x < 18) || (x > 52 && x < 58)) continue;
  tile(1, 16, x, 1);
  tile(1, 16, x, 26);
}
for (let y = 4; y < 23; y += 2) [15, 55].forEach((x) => tile(3, 17, x, y));
[14, 15, 16].forEach((x, i) => tile(2 + i, 16, x, 24)); // the crossing to the gas station
[25, 26, 27].forEach((y) => tile(0, 16, 52, y));

startAt(OUR_BLOCK);

// The condo, the mall, and the hotel are one connected block. The condo takes the left half, the mall the right half,
// and the hotel stands at the back of the mall.

// Left half: Galleria Residences, Tower 1 in front
block(136, 52, 296, 316);
tower(344, 142, 88, 299, "6b7280", true);
tower(256, 100, 90, 299, "5f6673", true);
tower(136, 58, 122, 299, "545a66");

// The shops along its foot, simpler than ours: a sign, windows, and glass doors with handles
function storefront(x, width, wall) {
  box(x, 298, width, 70, wall);
  fill(x + 1, 299, width - 2, 2, "eceef3");
  fill(x + 1, 364, width - 2, 3, "7f8393");
}
function glassDoor(x) {
  glass(x, 325, 16, 43);
  fill(x + 3, 344, 2, 10, "f3f1ec"); // the handle
}
/** A sign with a thin gold line inside its edge */
function sign(x, y, width, height, color) {
  box(x, y, width, height, color);
  fill(x + 2, y + 2, width - 4, 1, "d9a441");
  fill(x + 2, y + height - 3, width - 4, 1, "d9a441");
  fill(x + 2, y + 2, 1, height - 4, "d9a441");
  fill(x + width - 3, y + 2, 1, height - 4, "d9a441");
}

storefront(136, 84, "b9bdc9"); // snacks: a window on each side of the doors
glass(140, 325, 22, 36);
glass(194, 325, 22, 36);
glass(164, 325, 29, 43, 2);
fill(178, 325, 1, 43, INK);
fill(174, 344, 2, 10, "f3f1ec"); // the handles
fill(181, 344, 2, 10, "f3f1ec");
sign(140, 303, 76, 18, "1f4a3c");
storefront(230, 60, "b9bdc9"); // the water station
glass(233, 325, 35, 36, 2);
glassDoor(271);
sign(231, 303, 58, 18, "14406b");

box(219, 298, 12, 70, "7f8596"); // the pillar between them
fill(221, 299, 2, 68, "a3a8b7");
box(217, 298, 16, 5, "9a9fae");
box(217, 362, 16, 6, "5c6078");

// The Laundry Butler: the only real shopfront in the row
const shop = { x: 289, y: 298 };
draw(map, street, shop.x, shop.y, { x: 73, y: 78, width: 143, height: 70 });
for (const [y, width] of [
  [35, 12],
  [43, 9],
  [51, 14],
]) {
  fill(shop.x + 19, shop.y + y, width, 2, "2b3a63"); // the writing on its posters
}
for (const [x, y, width] of [
  [103, 36, 20],
  [106, 41, 14],
  [104, 46, 18],
]) {
  fill(shop.x + x, shop.y + y, width, 2, "2b3a63");
}

// Right half, at the back: Summit Galleria, on the mall's roof garden
box(432, 150, 280, 42, "d8cdb8");
for (let x = 438; x < 708; x += 9) fill(x, 156, 1, 34, "c9bca3");
box(484, 66, 176, 112, "8a3345");
fill(485, 67, 174, 3, "b14d5e");
for (const x of [484, 652]) {
  box(x, 66, 8, 112, "f1dfbd"); // stone corners
  for (let y = 72; y < 174; y += 8) fill(x + 1, y, 6, 1, "cfb98f");
}
box(478, 58, 188, 10, "f1dfbd");
fill(479, 64, 186, 2, "d9a441");
box(536, 44, 72, 16, "8a3345"); // the crest, with two flags
box(532, 40, 80, 6, "f1dfbd");
for (const x of [500, 642]) {
  fill(x, 42, 1, 17, INK);
  fill(x + 1, 42, 9, 6, "d9a441");
}
for (const y of [72, 134]) {
  for (const x of [498, 516, 534, 600, 618, 636]) {
    box(x, y, 12, 15, "ffd98a");
    fill(x + 1, y + 1, 10, 3, "fff1c9");
    fill(x + 1, y + 1, 2, 13, "c65a6b"); // curtains
    fill(x + 9, y + 1, 2, 13, "c65a6b");
    fill(x - 2, y + 15, 16, 2, "f1dfbd");
  }
}
sign(524, 97, 96, 28, "3a1420");
box(556, 146, 32, 32, "ffd98a"); // the lobby
fill(571, 147, 2, 31, INK);
fill(559, 150, 4, 20, "fff1c9");
fill(575, 150, 4, 20, "fff1c9");
box(550, 140, 44, 8, "d9a441");
fill(551, 141, 42, 2, "ffe6a6");
fill(562, 178, 20, 13, "b14d5e"); // the red carpet

// The buffet on the roof garden: tables under umbrellas
for (const [x, color] of [
  [446, "dd5a4a"],
  [676, "2f9f8a"],
]) {
  fill(x + 8, 162, 2, 18, INK);
  box(x - 2, 175, 22, 5, "fff8ea");
  fill(x + 1, 173, 4, 2, "e0813c");
  fill(x + 12, 173, 4, 2, "3fd0a8");
  fill(x + 1, 180, 2, 6, INK);
  fill(x + 15, 180, 2, 6, INK);
  for (let i = 0; i < 5; i++) fill(x + 5 - i * 2, 154 + i * 2, 8 + i * 4, 2, i % 2 ? "fff8ea" : color);
  fill(x - 4, 164, 26, 1, INK);
}

// Right half, in front: Robinsons Galleria
box(432, 190, 280, 178, "f0e4cf");
box(432, 190, 280, 9, "c9b594");
fill(433, 191, 278, 2, "fff8ea");
for (const x of [441, 621]) {
  glass(x, 208, 82, 30, 4); // the upper floor
  fill(x, 238, 82, 3, "c9b594");
}
fill(433, 250, 278, 4, "d9a441");
fill(433, 254, 278, 1, INK);
const MANNEQUINS = ["dd5a4a", "2f86cf", "e0a53c", "7a5bb5"];
MANNEQUINS.forEach((color, i) => {
  const x = [447, 487, 627, 667][i];
  fill(x + 4, 217, 4, 4, "8a5a33"); // clothes in the upper windows
  fill(x + 2, 221, 8, 9, color);
  fill(x + 3, 230, 6, 6, "3a3f52");
});

// Its four shops on the ground floor: fashion, a bakery, a grocery, and a café
[
  [440, "dd5a4a"],
  [484, "e0a53c"],
  [620, "3a9d5d"],
  [664, "2f86cf"],
].forEach(([x, color], shopNumber) => {
  glass(x, 304, 40, 50);
  fill(x + 2, 338, 36, 15, "b27a48");
  fill(x + 2, 338, 36, 2, "e3b27f");
  for (let i = 0; i < 4; i++) {
    const left = x + 4 + i * 9;
    if (shopNumber === 0) {
      fill(left, 322, 6, 9, ["dd5a4a", "fff8ea", "7a5bb5", "2f9f8a"][i]);
      fill(left + 2, 320, 2, 2, INK);
    } else if (shopNumber === 1) {
      fill(left, 332, 7, 5, "d18b3f");
      fill(left + 1, 332, 5, 2, "f3c67c");
    } else if (shopNumber === 2) {
      fill(left, 331, 7, 6, ["dd5a4a", "e0a53c", "5fbf55", "dd5a4a"][i]);
      fill(left + 1, 331, 2, 2, "ffffff");
    } else {
      fill(left, 332, 5, 5, "ffffff");
      fill(left + 5, 333, 2, 2, "ffffff");
      fill(left + 2, 328, 1, 2, "ffffff");
    }
  }
  stripes(x - 1, 293, 42, color);
  planter(x + 5, 360, 30);
});

// The glass hall in the middle, with the way in
for (let i = 0; i < 4; i++) box(530 + i * 4, 202 - i * 4, 84 - i * 8, 10, "f0e4cf");
box(530, 206, 84, 162, "f0e4cf");
glass(536, 212, 72, 46, 4);
fill(536, 235, 72, 1, INK);
box(476, 262, 192, 30, "112448"); // the sign, with light bulbs around it
for (let x = 480; x < 666; x += 8) for (const y of [264, 288]) fill(x, y, 2, 2, "ffe08a");
for (const y of [272, 280]) for (const x of [478, 664]) fill(x, y, 2, 2, "ffe08a");
glass(536, 298, 72, 70, 4);
fill(571, 298, 2, 70, INK);
fill(566, 330, 2, 14, "f0e4cf");
fill(576, 330, 2, 14, "f0e4cf");
fill(550, 366, 44, 3, "7a5bb5"); // the doormat

// Across Gen. Maxilom Avenue
block(772, 80, 68, 90, 12);
block(772, 232, 68, 110, 12);

// Across Industry Street: a gray neighbor at the back, and a gas station on about a third of the block. The station is a
// rest stop: a store with a restaurant on the open deck above it, and the pumps beside it. Red and yellow, without a
// brand's logo.
startAt(0);
const RED = "d9262b";
const YELLOW = "fbce07";
const STEEL = "33363f";
const WOOD = "b27a48";

block(10, 58, 204, 124, 18);
[14, 72, 130, 188].forEach((x) => tree(x, 228));

// The building, 120 wide. Upstairs: a wooden back wall, a black steel frame with solar panels on it, and a railing.
box(6, 250, 120, 118, "f3f1ec");
box(8, 252, 88, 45, WOOD);
for (let y = 260; y < 294; y += 6) fill(9, y, 86, 1, "9a6539");
fill(9, 253, 86, 4, "7d5230"); // the shade under the roof
box(3, 245, 126, 8, STEEL);
fill(4, 246, 124, 2, "5c6070");
for (const x of [12, 38, 64]) {
  box(x, 237, 24, 9, "24427c");
  fill(x + 1, 238, 22, 1, "7fa3dd");
  for (const line of [8, 16]) fill(x + line, 238, 1, 7, "7fa3dd");
}
for (const [x, color] of [
  [32, YELLOW],
  [60, "7a5bb5"],
]) {
  fill(x + 2, 260, 8, 12, INK); // two round signs, left blank
  fill(x, 262, 12, 8, INK);
  fill(x + 3, 261, 6, 10, color);
  fill(x + 1, 263, 10, 6, color);
}
for (const x of [19, 50, 79]) {
  fill(x + 2, 253, 1, 6, INK); // lamps
  fill(x, 259, 5, 3, YELLOW);
  fill(x + 1, 262, 3, 1, "fff1c9");
}
for (const x of [14, 41, 68]) {
  fill(x, 275, 3, 12, "2f5fa8"); // blue seats around the tables
  fill(x + 18, 275, 3, 12, "2f5fa8");
  fill(x + 5, 279, 11, 2, "fff8ea");
  fill(x + 7, 277, 3, 2, "e0813c");
  fill(x + 12, 277, 2, 2, "ffffff");
}
for (const x of [8, 93]) fill(x, 252, 3, 45, STEEL);
fill(8, 284, 88, 2, STEEL);
fill(9, 286, 86, 9, "a9cfdf");
for (let x = 8; x < 96; x += 11) fill(x, 284, 1, 12, STEEL);
box(99, 255, 24, 39, "2f6b3c"); // the wall with plants
for (let y = 0; y < 6; y++) {
  for (let x = 0; x < 3; x++) fill(101 + x * 7, 257 + y * 6, 4, 3, ["3f8a4c", "62ad63", "24806f"][(x * 2 + y) % 3]);
}

box(3, 295, 126, 21, YELLOW); // the band between the floors, with room for its name
fill(4, 296, 124, 2, "ffe98a");
fill(4, 298, 124, 14, "a3161d");
fill(4, 312, 124, 3, RED);

// Downstairs: the store, its doors, the cold drinks, and the oil change bay with its shutter half up
glass(10, 320, 38, 42, 2);
for (const [y, colors] of [
  [331, ["dd5a4a", "e0a53c", "5fbf55", "2f86cf"]],
  [341, ["2f86cf", "fff8ea", "dd5a4a", "7a5bb5"]],
  [351, ["e0a53c", "7a5bb5", "2f86cf", "fff8ea"]],
]) {
  colors.forEach((color, i) => fill(13 + i * 8, y, 5, 5, color));
  fill(11, y + 5, 36, 2, WOOD);
}
glass(51, 320, 26, 48, 2);
fill(61, 340, 2, 9, "f0e4cf");
fill(66, 340, 2, 9, "f0e4cf");
fill(52, 366, 24, 3, RED);
box(80, 320, 15, 42, "bfe3f2");
for (let y = 324; y < 358; y += 8) {
  for (let i = 0; i < 4; i++)
    fill(82 + i * 3, y, 2, 5, ["dd5a4a", "5fbf55", "e0a53c", "2f86cf"][(i + (y - 324) / 8) % 4]);
  fill(81, y + 5, 13, 1, "7b9bb0");
}
box(98, 320, 25, 48, "3a3f4c");
for (let y = 321; y < 335; y += 4) fill(99, y, 23, 3, "c3c7d2");
fill(99, 335, 23, 2, RED);
for (const [x, color] of [
  [101, RED],
  [113, YELLOW],
]) {
  fill(x, 356, 7, 11, color); // oil drums
  fill(x, 360, 7, 1, INK);
}

// The canopy beside it, on red columns, with pumps on an island
fill(138, 311, 50, 3, "7f8196"); // the shade under it
box(159, 310, 8, 60, RED);
fill(161, 311, 2, 58, "f0686b");
box(131, 290, 64, 22, YELLOW);
fill(132, 291, 62, 3, "fffdf5");
fill(132, 306, 62, 5, RED);
for (const x of [140, 176]) fill(x, 312, 10, 2, "fff1c9"); // its lights
box(136, 368, 54, 7, "9498a9");
fill(137, 369, 52, 2, "c9ccd6");
for (const x of [143, 169]) {
  box(x, 335, 14, 35, "f3f1ec");
  box(x - 1, 330, 16, 7, RED);
  box(x + 2, 339, 10, 9, "2b303c");
  fill(x + 4, 341, 5, 2, "9be08a");
  fill(x + 4, 344, 3, 2, "9be08a");
  fill(x + 3, 351, 8, 2, YELLOW);
  fill(x + 1, 359, 12, 10, RED);
}
for (const x of [140, 184]) {
  fill(x, 344, 2, 17, INK); // the hoses
  fill(x - 1, 341, 4, 5, "5c6078");
}

// The price sign on the corner
box(198, 270, 21, 102, "f3f1ec");
fill(199, 271, 19, 14, RED);
fill(199, 284, 19, 4, YELLOW);
["2f5fa8", RED, "3a9d5d", "7a5bb5", "e0813c"].forEach((color, i) => {
  fill(200, 292 + i * 12, 17, 9, color);
  fill(202, 295 + i * 12, 5, 3, "ffffff"); // the fuel
  fill(209, 294 + i * 12, 7, 5, "2b303c"); // its price
  fill(210, 296 + i * 12, 5, 1, YELLOW);
});
drawOn(front);
planter(197, 371, 20);
drawOn(map);

startAt(OUR_BLOCK);
// Both maps start from here: the buildings, before anything that stands or drives in front of them
const buildings = { map: Buffer.from(map.data), front: Buffer.from(front.data) };

const car = (column, row, x, y, width, height = 2) => {
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) tile(column + i, row + j, x + i, y + j);
};
// People who stay where they are. `row` picks the customer, and `frame` the way they face.
const person = (sheet, row, frame, x, feet) =>
  draw(canvas, sheet, x - 16, feet - 30, { x: frame * 32, y: row * 32, width: 32, height: 32 });
await mkdir(path.join(site, "public/map"), { recursive: true });
const signWords = ["The", "Laundry", "Butler"].map((word, i) => `<text x="36" y="${27 + i * 14}">${word}</text>`);
/** The logo and the words on our round sign, for our shop at this place */
const shopDetails = (x, y) => [
  [
    { name: "sign.png", x: x + 60, y: y + 3, width: 24 },
    { name: "logo.png", x: x + 58, y: y + 29, width: 28 },
  ],
  {
    x: x + 60,
    y: y + 3,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" fill="#f0ebe6" font-family="Arial, sans-serif"
      font-size="13" font-weight="700" text-anchor="middle">${signWords.join("")}</svg>`,
  },
];
// The towers and the hotel get more floors, and the mall loses a strip on each side, so it is as wide as the hotel. The
// phone map also leaves out strips of the gas station and the street, so the whole block fits a narrow screen. lib/map-layouts.json has the numbers for each map, and
// lib/block-map.ts moves the places a visitor can tap in the same way.
const layouts = JSON.parse(await readFile(path.join(site, "lib/map-layouts.json"), "utf8"));
// Each part grows by repeating its own rows, from the first up to the second: whole floors, or a stretch of street
const growing = [
  { until: 224, rows: [64, 80] }, // the gas station's side
  { until: 272, rows: [64, 96] }, // Industry Street
  { until: 277, rows: [64, 80] },
  { until: 402, rows: [78, 118] }, // Tower 1
  { until: 490, rows: [118, 158] }, // Tower 2
  { until: 576, rows: [158, 198] }, // Tower 3
  { until: 864, rows: [67, 97], plain: 3 }, // the hotel, without repeating the trim under its roof
  { until: 912, rows: [64, 96] }, // Gen. Maxilom Avenue
  { until: 944, rows: [90, 110] }, // the neighbor across it
];

function layOut(data, { width, cuts, taller, below = 0 }) {
  const columns = [...Array(width).keys()].filter((x) => !cuts.some(([from, to]) => x >= from && x < to));
  const picture = blank(columns.length, ROWS * TILE + taller + below);
  columns.forEach((x, toX) => {
    const {
      rows: [from, to],
      plain = 0,
    } = growing.find(({ until }) => x < until);
    for (let toY = 0; toY < picture.height; toY++) {
      let y = toY;
      if (toY >= to + taller) y = toY - taller;
      else if (toY >= to) y = from + ((toY - to) % (to - from));
      if (toY >= to && y < from + plain) y = to - 4;
      y = Math.min(y, ROWS * TILE - 1); // more pavement below
      const source = (y * map.width + x) * 4;
      data.copy(picture.data, (toY * picture.width + toX) * 4, source, source + 4);
    }
  });
  return picture;
}

/** Where a column of the block is on one of the maps */
const moved = (x, { cuts }) => cuts.reduce((to, [from, end]) => to - Math.min(Math.max(x - from, 0), end - from), x);

// Laptops and tablets: the bus stop in front of the mall, trees, cars, and people
const { taller } = layouts.wide;
const wideMap = { ...layOut(buildings.map, layouts.wide), wide: true };
const wideFront = { ...layOut(buildings.front, layouts.wide), wide: true };
const lower = taller / TILE;
drawOn(wideMap);
for (const x of [436, 622]) fill(x, 291 + taller, 6, 75, "f0e4cf"); // where the strips were: what is left of the windows
for (const x of [436, 627]) fill(x, 208 + taller, 1, 30, INK);
[-114, 30, 190, 350, 510, 670].forEach((x) => tree(x, 478 + taller));
car(15, 14, 8.6, 25.4 + lower, 2);
car(15, 16, 35, 24.9 + lower, 2);
car(21, 17, 40.6, 26.6 + lower, 2, 1);
car(21, 17, -7, 26.6 + lower, 2, 1);
car(21, 17, 16, 0.4, 2, 1);
car(17, 14, 5.1, 6, 1);
car(17, 16, 7, 12 + lower, 1);
car(20, 16, 40.1, 16 + lower, 1);
drawOn(wideFront);
tile(6, 6, 38.6, 22.9 + lower);
tile(6, 7, 38.6, 23.9 + lower);
person(owner, 0, 0, shop.x + 42, 382 + taller); // beside our door
person(customers, 5, 18, 476, 388 + taller);
person(customers, 3, 0, 596, 388 + taller);
person(customers, 7, 6, 704, 388 + taller);
person(customers, 6, 0, -32, 388 + taller); // outside the store
await save(wideMap, "block.webp", ...shopDetails(shop.x, shop.y + taller));
await save(wideFront, "front.webp");

// Phones: zoomed in on the shops, with one map for each height. On a tall screen, more of the block across Osmeña
// Boulevard shows below, and on a very short one the trees there make way.
for (const [i, height] of layouts.phone.heights.entries()) {
  const layout = { ...layouts.phone, ...height };
  const { taller, below } = layout;
  const at = (x) => moved(x, layout);
  const lower = taller / TILE;
  const phoneMap = layOut(buildings.map, layout);
  const phoneFront = layOut(buildings.front, layout);
  drawOn(phoneMap);

  // Behind the gas station: gray neighbors and trees
  fill(4, 54, 102, 178 + taller, "aaa8bd");
  const neighbors = taller > 100 ? 2 : 1;
  const each = (136 + taller) / neighbors;
  for (let j = 0; j < neighbors; j++) block(7, 58 + j * each, 95, each - 12, 18);
  [8, 43, 78].forEach((x) => tree(x, 228 + taller));

  fill(at(365), 298 + taller, 1, 70, INK); // the left edge of the pillar
  sign(at(284), 303 + taller, 52, 18, "1f4a3c");
  fill(at(284) + 52, 303 + taller, 1, 18, "b9bdc9");
  fill(101, 312 + taller, 1, 63, INK); // and the right edge of the pump's canopy post
  sign(at(674) - 1, 97 + taller, 86, 28, "3a1420"); // the hotel's
  for (const x of [at(792), at(792) + 1, at(792) + 2, at(792) + 3, at(792) + 4]) {
    draw(phoneMap, phoneMap, x, 42, { x: at(804), y: 42, width: 1, height: 6 }); // the end of a flag
  }

  // The sides of the department store, drawn again for their new width: a window upstairs, and a shop below
  for (const [x, clothes, color] of [
    [at(576) + 1, "2f86cf", "e0a53c"],
    [at(758), "e0a53c", "3a9d5d"],
  ]) {
    fill(x, 206 + taller, 23, 36, "f0e4cf");
    glass(x + 2, 208 + taller, 19, 30);
    fill(x + 2, 238 + taller, 19, 3, "c9b594");
    fill(x + 10, 217 + taller, 4, 4, "8a5a33");
    fill(x + 8, 221 + taller, 8, 9, clothes);
    fill(x + 9, 230 + taller, 6, 6, "3a3f52");
    fill(x, 293 + taller, 23, 74, "f0e4cf");
    glass(x + 2, 304 + taller, 19, 50);
    fill(x + 3, 338 + taller, 17, 15, "b27a48");
    fill(x + 3, 338 + taller, 17, 2, "e3b27f");
    for (const left of [x + 4, x + 12]) {
      fill(left, 332 + taller, 7, 5, color === "e0a53c" ? "d18b3f" : "dd5a4a");
      fill(left + 1, 332 + taller, color === "e0a53c" ? 5 : 2, 2, color === "e0a53c" ? "f3c67c" : "ffffff");
    }
    stripes(x + 2, 293 + taller, 18, color);
    planter(x + 4, 360 + taller, 15);
  }

  if (below > 0) for (const x of [-60, 154, 368]) block(x, 492 + taller, 200, below + 40);
  if (below >= 0) [-8, 108, 224, 340, 456].forEach((x) => tree(x, 478 + taller));
  car(21, 17, 2, 26.6 + lower, 2, 1);
  car(15, 14, 13.5, 25.4 + lower, 2);
  car(15, 16, 7, 24.9 + lower, 2);
  car(21, 17, 14, 0.4, 2, 1);
  car(17, 14, 7.1, 4, 1);
  car(17, 16, 7.1, 12.8 + lower, 1);

  drawOn(phoneFront);
  const shopX = at(shop.x + OUR_BLOCK);
  person(owner, 0, 0, shopX + 42, 382 + taller);
  person(customers, 5, 18, at(576) + 12, 388 + taller);
  person(customers, 3, 0, at(758) + 12, 388 + taller);
  person(customers, 6, 0, 74, 388 + taller);
  drawOn(map);
  await save(phoneMap, `block-phone-${i}.webp`, ...shopDetails(shopX - OUR_BLOCK, shop.y + taller));
  await save(phoneFront, `front-phone-${i}.webp`);
}

// The doors that open, cut out of the finished map so what is on the glass parts with them. Six pictures side by side,
// from closed to open: each half slides behind what is next to it. Their places are in lib/block-map.ts too.
const FRAMES = 6;

async function slidingDoors(name, { x, y, width, height }, drawInside) {
  const half = Math.ceil(width / 2);
  const widest = Math.floor(width / 2) - 4; // a little of each half stays in view
  const picture = blank(width, height);
  drawOn(picture);
  drawInside();
  drawOn(map);

  const cut = (left, part) =>
    sharp(path.join(site, "public/map/block.webp"))
      .extract({
        left: (moved(x + OUR_BLOCK, layouts.wide) + left) * SCALE,
        top: (y + taller) * SCALE,
        width: part * SCALE,
        height: height * SCALE,
      })
      .png()
      .toBuffer();
  const room = await sharp(picture.data, { raw: { width, height, channels: 4 } })
    .resize(width * SCALE, height * SCALE, { kernel: "nearest" })
    .png()
    .toBuffer();

  const slides = [];
  for (let i = 0; i < FRAMES; i++) {
    const left = i * width * SCALE;
    const open = Math.round((i / (FRAMES - 1)) * widest);
    slides.push(
      { input: room, left, top: 0 },
      { input: await cut(open, half - open), left, top: 0 },
      { input: await cut(half, width - half - open), left: left + (half + open) * SCALE, top: 0 },
    );
  }
  const size = { width: FRAMES * width * SCALE, height: height * SCALE, channels: 4, background: "#000" };
  await sharp({ create: size })
    .composite(slides)
    .webp({ lossless: true })
    .toFile(path.join(site, "public/map", name));
}

await slidingDoors("doors-shop.webp", { x: shop.x + 49, y: shop.y + 27, width: 45, height: 41 }, () => {
  fill(0, 0, 45, 41, "6b6157");
  fill(0, 0, 45, 3, "fff1c9"); // the ceiling light
  for (const x of [1, 16, 31]) {
    box(x, 11, 13, 19, "f3f1ec"); // washers
    fill(x + 2, 13, 9, 2, "2f86cf");
    box(x + 2, 17, 9, 9, "8cc7e2");
    fill(x + 4, 19, 2, 2, "dff2fb");
  }
  fill(0, 30, 45, 11, "b0a89d");
});
await slidingDoors("doors-store.webp", { x: 554, y: 299, width: 36, height: 67 }, () => {
  fill(0, 0, 36, 67, "f7e6c4");
  fill(0, 0, 36, 4, "fff8ea");
  fill(0, 50, 36, 17, "d9c7a6");
  for (let i = 0; i < 12; i++) fill(4 + i * 2, 50 - i * 4, 8, 4, i % 2 ? "8d8fa3" : "6f7288"); // the escalator
});
await slidingDoors("doors-hotel.webp", { x: 557, y: 147, width: 30, height: 30 }, () => {
  fill(0, 0, 30, 30, "fff1c9");
  fill(14, 0, 2, 5, "d9a441"); // the chandelier
  fill(9, 5, 12, 3, "d9a441");
  fill(0, 22, 30, 8, "b14d5e");
  box(5, 14, 20, 9, "8a5a33"); // the front desk
});

// The front of the department store's glass hall, drawn over the customer on the way up to the hotel: the walls hide
// them, and the windows let them show
const hall = { x: 530, y: 190, width: 84, height: 178 };
const windows = [
  { x: 536, y: 212, width: 72, height: 46 },
  { x: 536, y: 298, width: 72, height: 70 },
];
const hallFront = blank(hall.width, hall.height);
for (let y = 0; y < hall.height; y++) {
  for (let x = 0; x < hall.width; x++) {
    const from = ((hall.y + y) * map.width + hall.x + OUR_BLOCK + x) * 4;
    const to = (y * hall.width + x) * 4;
    map.data.copy(hallFront.data, to, from, from + 4);
    const [red, green, blue] = map.data.subarray(from, from + 3);
    const isGlass = windows.some(
      (one) =>
        hall.x + x >= one.x && hall.x + x < one.x + one.width && hall.y + y >= one.y && hall.y + y < one.y + one.height,
    );
    if (isGlass && blue > red + 30 && green > red) hallFront.data[to + 3] = 90;
  }
}
await save(hallFront, "hall-front.webp");

// The customer who walks to the place that was picked: 6 steps each, facing us, right, away, and left
const walker = blank(24 * 32, 32);
draw(walker, customers, 0, 0, { x: 0, y: 4 * 32, width: 24 * 32, height: 32 });
await save(walker, "walker.webp");
