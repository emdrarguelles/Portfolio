import type { ReactNode, SVGProps } from "react";
import type { ServiceId } from "@/lib/catalog";

// Line icons drawn for this site, in the style of the menu's. They only decorate the words
// beside them, so screen readers skip them (aria-hidden).
function Icon({ children, ...props }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export const PhoneIcon = () => (
  <Icon>
    <path d="M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2Z" />
  </Icon>
);

export const MessageIcon = () => (
  <Icon>
    <path d="M12 4c5 0 8.5 3.2 8.5 7.3s-3.5 7.3-8.5 7.3c-.9 0-1.8-.1-2.6-.3L5.5 20.5v-3.7a6.9 6.9 0 0 1-2-5.5C3.5 7.2 7 4 12 4Z" />
    <path d="m8 12.5 2.5-2 3 2 2.5-2" />
  </Icon>
);

// The message apps' logos, in the site's own black on white like the icons beside them
function AppLogo({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width="48"
      height="48"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="24" cy="24" r="24" fill="var(--white)" />
      {children}
    </svg>
  );
}

const HANDSET =
  "M18.6 16.2c.6-.6 1.5-.5 1.9.2l1.7 2.8c.3.5.2 1.1-.2 1.6l-1.1 1.2c1 2.1 2.6 3.8 4.8 4.9l1.3-1.1c.4-.4 1-.5 1.6-.2l2.8 1.6c.7.4.9 1.3.3 1.9l-1.2 1.4c-.8.8-1.9 1.1-3 .8-5.6-1.6-9.8-5.9-11-11.3-.2-1 .1-2 .8-2.7Z";

export const MessengerLogo = () => (
  <AppLogo>
    <path
      fill="var(--black)"
      d="M24 10.5c-7.9 0-14 5.7-14 13 0 3.9 1.7 7.2 4.5 9.6v5l4.7-2.5c1.5.4 3.100.6 4.8.6 7.9 0 14-5.5 14-12.7s-6.1-13-14-13Z"
    />
    <path stroke="var(--white)" strokeWidth="2.8" d="m16.2 27 5.3-5.5 5 4 5.3-5.5" />
  </AppLogo>
);

export const WhatsAppLogo = () => (
  <AppLogo>
    <path
      stroke="var(--black)"
      strokeWidth="2.8"
      d="M24.2 10.8a13 13 0 0 0-11.2 19.6L11 37.2l7-1.9a13 13 0 1 0 6.2-24.5Z"
    />
    <path fill="var(--black)" d={HANDSET} />
  </AppLogo>
);

export const ViberLogo = () => (
  <AppLogo>
    <path
      stroke="var(--black)"
      strokeWidth="2.8"
      d="M18.5 11h11a7 7 0 0 1 7 7v10a7 7 0 0 1-7 7h-4.5l-4.5 4.5V35h-2a7 7 0 0 1-7-7V18a7 7 0 0 1 7-7Z"
    />
    <path fill="var(--black)" d={HANDSET} />
    <path stroke="var(--black)" strokeWidth="1.7" d="M25.5 15.8a6.5 6.5 0 0 1 6.5 6.5M25.7 19.2a3 3 0 0 1 3 3" />
  </AppLogo>
);

export const FacebookIcon = () => (
  <Icon>
    <path d="M14 21v-7.5h2.7l.5-3.2H14V8.5c0-1 .5-1.7 1.8-1.7h1.5V4a13 13 0 0 0-2.3-.2c-2.6 0-4.2 1.5-4.2 4.3v2.2H8v3.2h2.8V21Z" />
  </Icon>
);

export const PinIcon = () => (
  <Icon>
    <path d="M12 21c4-4.6 6.5-7.8 6.5-11a6.5 6.5 0 0 0-13 0c0 3.2 2.5 6.4 6.5 11Z" />
    <circle cx="12" cy="10" r="2.3" />
  </Icon>
);

export const ArrowUpIcon = () => (
  <Icon strokeWidth="2.2">
    <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />
  </Icon>
);

export const HouseIcon = () => (
  <Icon>
    <path d="m3.5 11.5 8.5-8 8.5 8M6 9.5V20h4v-5.5h4V20h4V9.5" />
  </Icon>
);

// The four service drawings follow the ones on the shop's menu board
const serviceDrawings: Record<ServiceId, ReactNode> = {
  wash: (
    <>
      <path d="M17 11 5 16l4 9 5-2v20h20V23l5 2 4-8M17 11c1 4 3 6 7 6 2 0 4-1 5-2" />
      <path d="M36 3c.6 4 2 5.4 6 6-4 .6-5.4 2-6 6-.6-4-2-5.4-6-6 4-.6 5.4-2 6-6ZM24 23c.4 2.7 1.3 3.6 4 4-2.7.4-3.6 1.3-4 4-.4-2.7-1.3-3.6-4-4 2.7-.4 3.6-1.3 4-4Z" />
    </>
  ),
  dry: (
    <>
      <path d="M35 28V7a2 2 0 0 0-2-2H9a2 2 0 0 0-2 2v34a2 2 0 0 0 2 2h13M7 13h28M12 9h7M25 9h1M30 9h1" />
      <circle cx="21" cy="23" r="7" />
      <path d="M17 24c2.7-2.5 5.3 2 8-.8" />
      <path d="M28 32h14M28 32a2.7 2.7 0 0 0 0 5.5M42 32a2.7 2.7 0 0 1 0 5.5M27 37.5h16a2.7 2.7 0 0 1 0 5.5H27a2.7 2.7 0 0 1 0-5.5Z" />
    </>
  ),
  press: (
    <>
      <path d="M4 40h40l-5-17H22C12 23 5 30 4 40ZM19 23v-8h16l4 8M15 33h12M33 33h1M38 33h.5" />
      <path d="M9 7v8M5 11h8M42 5v6M39 8h6" />
    </>
  ),
  "drop-off": (
    <>
      <path d="M8 14a8 8 0 0 1 16 0h5M8 14h16M9 14v4a7 7 0 0 0 14 0v-4M3 43v-6a9 9 0 0 1 9-9h7" />
      <path d="M23 25h21v16H23ZM30 25v6l3.5-2 3.5 2v-6M11 35v4a3 3 0 0 0 3 3h9" />
    </>
  ),
};

export const ServiceIcon = ({ id }: { id: ServiceId }) => (
  <Icon viewBox="0 0 48 48" strokeWidth="2">
    {serviceDrawings[id]}
  </Icon>
);
