"use client";

import { useEffect, useRef } from "react";
import styles from "./SiteMenu.module.css";

const MENU_ID = "site-menu";

// Links to the parts of this page, in the order they come. Customer sign-in will get its place after them (see README.md).
const links = [
  { href: "#about", label: "About us" },
  { href: "#why-us", label: "Why us" },
  { href: "#prices", label: "Prices" },
  { href: "#nearby", label: "Nearby" },
  { href: "#questions", label: "Questions" },
  { href: "#contact", label: "Contact" },
];

// Laptops show the links in a row. Phones and tablets keep them behind the burger button, as a `popover`: the
// browser opens it, and closes it with Esc or a tap outside. Our script only closes it after a link is chosen, and
// when a tablet is turned sideways and the row of links takes over.
export function SiteMenu() {
  const menu = useRef<HTMLElement>(null);

  useEffect(() => {
    const laptop = matchMedia("(min-width: 62rem)");
    const close = () => menu.current?.hidePopover();
    laptop.addEventListener("change", close);
    return () => laptop.removeEventListener("change", close);
  }, []);

  return (
    <>
      <button type="button" popoverTarget={MENU_ID} aria-label="Menu" className={styles.burger}>
        <span className={styles.lines} />
      </button>
      <nav ref={menu} id={MENU_ID} popover="auto" aria-label="Main" className={styles.menu}>
        <ul>
          {links.map((link) => (
            <li key={link.href}>
              <a href={link.href} onClick={() => menu.current?.hidePopover()}>
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
