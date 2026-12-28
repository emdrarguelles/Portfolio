// Things to do while the laundry is being done, like the activities brochure at a resort's front desk, shown on a
// map of our block. The places belong to other businesses, so each one starts as a draft: take `draft` out only after
// its owner has agreed to the words.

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
  /** Our guess at the time it takes, there and back included, for "I have 30 minutes" */
  minutes: number;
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
    text: "Bring your empty containers along with your laundry, and take care of both in one trip.",
    minutes: 15,
    draft: true,
  },
  {
    spot: "store",
    label: "Snacks",
    title: "Grab a snack",
    place: "Uncle John’s",
    where: "Past the water station, beside the Tower 1 entrance",
    text: "Pick up something to eat or drink, then come back and watch your laundry spin.",
    minutes: 15,
    draft: true,
  },
  {
    spot: "gas",
    label: "Fuel and food",
    title: "Fuel up, or take a break",
    place: "Shell",
    where: "Across Industry Street",
    text: "Fill the tank, pick up something from the store, or have a meal at the restaurant upstairs.",
    minutes: 20,
    actions: [directions(10.302622, 123.910954)],
    draft: true,
  },
  {
    spot: "mall",
    label: "Shop and eat",
    title: "Shop, eat, and run errands",
    place: "Robinsons Galleria Cebu",
    where: "Connected to our building",
    text: "Have a meal, do your groceries, or tick off that errand you have been putting off.",
    minutes: 60,
    actions: [directions(10.303108, 123.911772)],
    draft: true,
  },
  {
    spot: "hotel",
    label: "Buffet and rooms",
    title: "Enjoy a buffet, or book a room",
    place: "Summit Galleria Cebu",
    where: "Walk through the mall, all the way to the back",
    text: "Take your time over a good meal, or stay the night and wake up to clean clothes.",
    minutes: 120,
    actions: [directions(10.304888, 123.9105)],
    draft: true,
  },
];

/** What the page shows. The real site leaves the drafts out, and with nothing left the section is hidden. */
export function getSuggestions(): Suggestion[] {
  return siteIsLive ? suggestions.filter((item) => !item.draft) : suggestions;
}
