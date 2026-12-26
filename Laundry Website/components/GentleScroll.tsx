"use client";

import { useEffect } from "react";

// How long a glide takes. Raise these to slow it down.
const PAGE_MS = 900; // the wheel, to the next section
const SHORTEST_MS = 900; // a menu link, to a section close by
const LONGEST_MS = 1300; // a menu link, to a section far away
const TOP_MS = 700; // the arrow and the logo, back to the top

/** The wheel can turn the next page once this much of a glide is done, so the soft landing never feels like waiting */
const READY_AT = 0.6;

/** Two stops closer than this count as one */
const SAME_PLACE = 24;

/** Less than this left of a section is only its empty edge: not worth a stop of its own */
const EMPTY_EDGE = 48;

/** A pause this long in the wheel events means the visitor has started a new scroll */
const NEW_SCROLL_MS = 120;

/** Moves off quickly, then takes its time to settle. The long landing is what keeps it from feeling rushed. */
function ease(t: number) {
  const early = 1 - (1 - t) ** 1.6;
  return early * early * (3 - 2 * early);
}

const lessMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** What scrolls: on phones the box under the header, everywhere else the page itself (see globals.css) */
function getScroller() {
  const box = document.querySelector<HTMLElement>(".scroller");
  return box && getComputedStyle(box).overflowY === "auto" ? box : document.documentElement;
}

/** Where a section starts on the screen: under the header */
function getTopEdge(scroller: Element) {
  if (scroller !== document.documentElement) return scroller.getBoundingClientRect().top;
  return parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0;
}

const lastScroll = (scroller: Element) => scroller.scrollHeight - scroller.clientHeight;

/** The sections. On phones the prices are two screens: the menu board, then the notes. */
function getScreens() {
  return [...document.querySelectorAll("main > section, main > section > * > *")].filter(
    (part) => getComputedStyle(part).scrollSnapAlign === "start",
  );
}

/** Where the wheel stops: the top of each screen, and further down any that is taller than the visitor's, so nothing
 *  is skipped. The end of the page is last. */
function getStops(scroller: Element) {
  const edge = getTopEdge(scroller);
  const room = innerHeight - edge;
  const last = lastScroll(scroller);
  const stops: number[] = [];

  getScreens().forEach((screen, i, screens) => {
    const { top, bottom } = screen.getBoundingClientRect();
    const end = screens[i + 1]?.getBoundingClientRect().top ?? bottom;
    const start = scroller.scrollTop + top - edge;
    const hidden = end - top - room;

    stops.push(start);
    for (let shown = room * 0.85; shown < hidden; shown += room * 0.85) stops.push(start + shown);
    if (hidden > EMPTY_EDGE) stops.push(start + hidden);
  });

  return [...stops.filter((stop) => stop < last - SAME_PLACE), last];
}

// Two things move the page gently here:
// 1. A click on a link to a part of this page glides there, taking longer the further it goes. The browser's own
//    smooth scroll has a fixed speed that feels rushed on long jumps.
// 2. One turn of the wheel (or one swipe on the trackpad) goes to the next section. CSS scroll snapping was tried
//    first: it bounced back to the same section unless the wheel was turned hard. Fingers don't have that problem, so
//    touch uses the snapping in globals.css.
// Keyboard, scroll bar, and people who asked for less motion keep the browser's behavior.
export function GentleScroll() {
  useEffect(() => {
    let scroller: HTMLElement = document.documentElement;
    let frame = 0;
    let gliding = false;
    let ready = true;
    let destination = 0;
    let lastWheel = 0;

    function stop() {
      cancelAnimationFrame(frame);
      scroller.style.scrollSnapType = "";
      gliding = false;
      ready = true;
    }

    function glide(to: number, duration: number) {
      stop();
      scroller = getScroller();
      scroller.style.scrollSnapType = "none"; // it would fight the glide
      gliding = true;
      ready = false;
      destination = to;
      const from = scroller.scrollTop;
      const start = performance.now();

      const step = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - start) / duration));
        scroller.scrollTo({ top: from + (to - from) * ease(t), behavior: "instant" });
        ready = t >= READY_AT;
        if (t < 1) frame = requestAnimationFrame(step);
        else stop();
      };
      frame = requestAnimationFrame(step);
    }

    function onClick(event: MouseEvent) {
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
      const pressedByKeyboard = event.detail === 0;
      const opensElsewhere = event.ctrlKey || event.metaKey || event.shiftKey;
      if (!link || event.defaultPrevented || pressedByKeyboard || opensElsewhere || lessMotion()) return;

      const target = document.getElementById(link.hash.slice(1));
      if (!target && link.hash !== "#top") return;

      event.preventDefault();
      if (location.hash !== link.hash) history.pushState(null, "", link.hash);

      const box = getScroller();
      const wanted = target ? box.scrollTop + target.getBoundingClientRect().top - getTopEdge(box) : 0;
      const to = Math.max(0, Math.min(wanted, lastScroll(box)));
      glide(to, to === 0 ? TOP_MS : Math.min(LONGEST_MS, SHORTEST_MS + Math.abs(to - box.scrollTop) * 0.12));
    }

    function onWheel(event: WheelEvent) {
      const zooming = event.ctrlKey;
      const sideways = event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY);
      const messageOptionsOpen = document.querySelector(":popover-open") !== null;
      if (zooming || sideways || messageOptionsOpen || lessMotion()) {
        if (!zooming) stop();
        return;
      }

      event.preventDefault();

      // A trackpad keeps sending events for a while after the fingers lift. Those belong to the scroll that has
      // already turned the page. A mouse wheel sends whole notches (multiples of 120), and each one counts.
      const isNewScroll = event.timeStamp - lastWheel > NEW_SCROLL_MS;
      const wheelDelta = (event as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY;
      const isMouseNotch = wheelDelta !== undefined && wheelDelta !== 0 && wheelDelta % 120 === 0;
      lastWheel = event.timeStamp;
      if (!ready || event.deltaY === 0 || !(isNewScroll || isMouseNotch)) return;

      const box = getScroller();
      const stops = getStops(box);
      const from = gliding ? destination : box.scrollTop;
      const next =
        event.deltaY > 0
          ? stops.find((place) => place > from + SAME_PLACE)
          : stops.findLast((place) => place < from - SAME_PLACE);
      if (next !== undefined) glide(next, PAGE_MS);
    }

    document.addEventListener("click", onClick);
    addEventListener("wheel", onWheel, { passive: false });
    addEventListener("touchstart", stop, { passive: true });
    addEventListener("keydown", stop);
    return () => {
      stop();
      document.removeEventListener("click", onClick);
      removeEventListener("wheel", onWheel);
      removeEventListener("touchstart", stop);
      removeEventListener("keydown", stop);
    };
  }, []);

  return null;
}
