import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { siteIsLive, siteUrl } from "@/lib/site";
import "./globals.css";

// Outfit, the brochure's font. Served from our own site, so nothing loads from Google.
const outfit = localFont({
  src: "../assets/fonts/Outfit-Variable.woff2",
  weight: "100 900",
  variable: "--font-outfit",
  display: "swap",
  // Outfit has no peso sign. Off, so ₱ comes from the phone's own font and not from a smudged bold Arial.
  adjustFontFallback: false,
});

// Kenney's pixel font (CC0), for the names on the map
const pixelFont = localFont({
  src: "../assets/fonts/KenPixel-MiniSquare.woff2",
  variable: "--font-pixel",
  display: "swap",
  preload: false, // the map is far down the page
});

const title = "Laundry Service in Cebu City | The Laundry Butler";
const description =
  "Drop off your laundry for wash, dry, and fold, or use our self-service machines. At Galleria Residences, by Robinsons Galleria Cebu. Open daily, 8 AM to 8 PM.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: title, template: "%s | The Laundry Butler" },
  description,
  alternates: { canonical: "/" },
  robots: siteIsLive ? { index: true, follow: true } : { index: false, follow: false },
  openGraph: { type: "website", siteName: "The Laundry Butler", locale: "en_PH", url: "/", title, description },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: "#69c8ef" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-PH" className={`${outfit.variable} ${pixelFont.variable}`}>
      <body>{children}</body>
    </html>
  );
}
