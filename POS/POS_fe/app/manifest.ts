// The web app manifest (served at /manifest.webmanifest): lets Chrome and
// Samsung Internet put the POS on the tablet's home screen and open it
// without the address bar. Needs https. Opens on the Register; someone
// signed out gets the sign-in page first (proxy.ts).
// The name and colour follow the demo's type of shop (readBrand), so this is made on each
// request, not once at build time. The icons are always the laundry's.
import type { MetadataRoute } from "next";
import { readBrand } from "@/lib/data/demo-shop";

export const dynamic = "force-dynamic";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const brand = await readBrand();
  return {
    id: "/",
    name: `${brand.name} POS`,
    short_name: brand.shortName,
    description: `Point of sale for ${brand.name}`,
    start_url: "/register",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: brand.themeColor,
    icons: [
      { src: "/app-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/app-icon-512.png", sizes: "512x512", type: "image/png" },
      // Extra white around the logo: Android cuts this one to a circle or rounded square
      { src: "/app-icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
