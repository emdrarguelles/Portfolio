import { business } from "./business";
import { addOnsPrice, findService, fullServicePrice, peso, type Catalog } from "./catalog";

/** `tip` is shown in bold under the answer */
export type Question = { question: string; answer: string; tip?: string };

/** Answers take their numbers from the price list, so they can never disagree with it. */
export function getQuestions(catalog: Catalog): Question[] {
  const { minutes, freeExtraDrying, maxKilosPerLoad, fullServiceHours, cutOffs } = catalog;
  const wash = findService(catalog, "wash");
  const dry = findService(catalog, "dry");
  const press = findService(catalog, "press");
  const dropOff = findService(catalog, "drop-off");
  const addOns = catalog.addOns
    .map((item) => `${item.name.toLowerCase()} is ${peso(item.pricePerSachet)} per sachet`)
    .join(" and ");

  return [
    {
      question: "How much does laundry cost?",
      answer: `Washing is ${peso(wash.price)} per load and drying is ${peso(dry.price)} per load, up to ${maxKilosPerLoad} kg each. Pressing is ${peso(press.price)} per kilo. If you need add-ons, ${addOns}.`,
      tip: `To get the most out of each load, get as close to ${maxKilosPerLoad} kg as possible! Thanks!`,
    },
    {
      question: "How many kilos fit in one load?",
      answer: `Up to ${maxKilosPerLoad} kg. You pay per load, not per kilo, so ${maxKilosPerLoad / 2} kg costs the same as ${maxKilosPerLoad} kg. Anything heavier goes into another load.`,
    },
    {
      question: "How long do washing and drying take?",
      answer: `A wash runs for ${minutes.wash} minutes and a dry for ${minutes.dry} minutes, so ${minutes.wash + minutes.dry} minutes of machine time for both.`,
      tip: `Still not dry after ${minutes.dry} minutes? We’ll give it an extra ${freeExtraDrying} in the dryer for free.`,
    },
    {
      question: "When will my drop-off laundry be ready?",
      answer: `Our standard turnaround time is ${fullServiceHours.usual}, and as long as you drop off before ${cutOffs.sameDay}, it will be ready the same day. On busier days, it takes ${fullServiceHours.busy} or will be ready the next day. Laundry we receive after ${cutOffs.sameDay} is ready the next day. Ask us for a time when you drop it off. If you need it sooner, tell us: we never charge a rush fee.`,
    },
    {
      question: "Do jeans, bedding or delicates cost more?",
      answer:
        "Absolutely not! We treat all clothes equally. There is no extra charge for delicates, comforters, denim, towels or bulky items.",
      tip: "No labels, no limitations, just clean clothes.",
    },
    {
      question: "What does the drop-off fee cover?",
      answer: `Full service. You leave your laundry with us, and we wash, dry and fold it. You pay ${peso(dropOff.price)} once, however many loads you leave, plus the wash and dry prices. For example, one load comes to ${peso(fullServicePrice(catalog, 1))} and two loads to ${peso(fullServicePrice(catalog, 2))}. You can bring your own detergent and fabcon, or add a sachet of each from us, which makes one load ${peso(fullServicePrice(catalog, 1) + addOnsPrice(catalog))}.`,
    },
    {
      question: "Can I do my own laundry at the shop?",
      answer: `Yes. Self-service has no drop-off fee. We show you how the machines work, and you can bring your own detergent or buy it from us. Please start by ${cutOffs.selfService} so you can finish before we close.`,
    },
    {
      question: "Can you wash a big comforter?",
      answer:
        "Yes. We have one extra-large LG Titan washer and dryer for them. If yours is king-size or very thick, or you need it soon, call or message us first so we can tell you if it fits and when the machine is free.",
    },
    {
      question: "Do you accept carpets or rugs?",
      answer:
        "Cloth rugs and floor mats that fold, yes. We can’t wash any with rubber, wood or bristles, or carpets of any size, for full service or self-service. They can’t fold and turn freely in the machine, so both the item and the machine can get damaged. If you’re not sure about yours, ask us first.",
    },
    {
      question: "Do you pick up and deliver?",
      answer:
        "Yes, we do, but only for Galleria Residences Cebu (Towers 1 to 3) and Summit Galleria Cebu. It is free for residents of Galleria Residences. Anywhere else, you can book a Grab or Maxim rider and we will coordinate with them.",
    },
    {
      question: "Do you accept dry cleaning?",
      answer: "Sorry, we don’t currently accept dry cleaning. Please stay tuned for updates in the future.",
    },
    {
      question: "Are you open on Sundays?",
      answer: `Yes. We are open ${business.hours.days}, ${business.hours.shown}. Holiday hours can differ. We post updates at the shop, so drop by or give us a call to be sure.`,
    },
  ];
}
