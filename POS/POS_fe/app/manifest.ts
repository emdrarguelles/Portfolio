// The web app manifest (served at /manifest.webmanifest): lets Chrome and
// Samsung Internet put the POS on the tablet's home screen and open it
// without the address bar. Needs https. Opens on the Register; someone
// signed out gets the sign-in page first (proxy.ts).
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "The Laundry Butler POS",
    short_name: "Laundry POS",
    description: "Point of sale for The Laundry Butler",
    start_url: "/register",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#112448", // --brand-navy
    icons: [
      { src: "/app-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/app-icon-512.png", sizes: "512x512", type: "image/png" },
      // Extra white around the logo: Android cuts this one to a circle or rounded square
      { src: "/app-icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
