// Things to do while the laundry is being done, like the activities brochure at a resort's front desk, shown on a
// map of our block. Plain names only, such as "Hotel": saying what is near us needs nobody's permission. A business's
// own name, logo, or offers do, so mark that entry `draft` until its owner has agreed.

import type { SpotId } from "./block-map";
import { siteIsLive } from "./site";

export type Suggestion = {
  /** Its building on the map (lib/block-map.ts). One suggestion for each building. */
  spot: SpotId;
  /** On the map: one to three words, short enough not to touch the next label */
  label: string;
  title: string;
  place: string;
  /** How to find it from the shop */
  where: string;
  text: string;
  /** One more sentence where there is room for it. Phones leave it out, to keep the box small. */
  more?: string;
  /** How to book, call, or get there: https:// or tel: addresses */
  actions?: { label: string; href: string }[];
  /** Only for something that ends, such as a weekend market: the last day it shows, as "2027-01-31" */
  ends?: string;
  /** Not agreed with the owner yet. Never shown on the real site. */
  draft?: boolean;
};

const directions = (latitude: number, longitude: number) => ({
  label: "Get directions",
  href: `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=walking`,
});

const suggestions: Suggestion[] = [
  {
    spot: "water",
    label: "Water",
    title: "Refill your water",
    place: "Water refilling station",
    where: "Right beside us",
    text: "Bring your empty containers along with your laundry, or ask them about having your water delivered.",
  },
  {
    spot: "store",
    label: "Snacks",
    title: "Grab a snack",
    place: "Convenience store",
    where: "Past the water station, beside the Tower 1 entrance",
    text: "Pick up something to eat or drink, then come back and watch your laundry spin.",
  },
  {
    spot: "gas",
    label: "Gas Station",
    title: "Fuel up, or take a break",
    place: "Gas station",
    where: "Across Industry Street",
    text: "Fill up the tank, pick up something from the store, or check out the meal options upstairs.",
    actions: [directions(10.302622, 123.910954)],
  },
  {
    spot: "mall",
    label: "Department Store",
    title: "Run errands, or watch a movie",
    place: "Department store",
    where: "Next to our building",
    text: "Government offices, restaurants, and a grocery, all under one roof.",
    more: "Take your time and explore.",
    actions: [directions(10.303108, 123.911772)],
  },
  {
    spot: "hotel",
    label: "Hotel",
    title: "Enjoy a buffet, or book a room",
    place: "Hotel",
    where: "Up through the department store",
    text: "Sit down to a good meal, or stay the night and wake up to clean clothes.",
    actions: [directions(10.304888, 123.9105)],
  },
];

/** What the page shows. The real site leaves the drafts out, and with nothing left the section is hidden. */
export function getSuggestions(): Suggestion[] {
  return siteIsLive ? suggestions.filter((item) => !item.draft) : suggestions;
}
