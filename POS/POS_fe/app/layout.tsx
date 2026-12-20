// Root layout (server). Every page in the app is rendered inside this.
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import DemoBanner from "@/components/demo/DemoBanner";
import { isDemoEnv } from "@/lib/demo";
import "./globals.css";

// Brand fonts, from reference/Fonts (both under the SIL Open Font License,
// copies of the licences are in app/fonts). next/font serves them from this
// app, so nothing is loaded from Google at runtime.
const outfit = localFont({
  src: "./fonts/Outfit-VariableFont_wght.ttf",
  variable: "--font-body",
  display: "swap",
});

// Stand-in for the brand's "Victorian Britania" until that font file is
// available: swap the file here and every title changes with it.
const ptSerif = localFont({
  src: "./fonts/PTSerif-Bold.ttf",
  weight: "700",
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "The Laundry Butler POS", template: "%s | The Laundry Butler" },
  description: "Point of sale for The Laundry Butler",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // The tablet's keyboard makes the page shorter instead of lying over it
  interactiveWidget: "resizes-content",
  themeColor: "#112448", // --brand-navy, like app/manifest.ts
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${outfit.variable} ${ptSerif.variable}`}>
      <body>
        {children}
        {/* Demo site only (DEMO_MODE=1 on the server) */}
        {isDemoEnv(process.env) && <DemoBanner />}
      </body>
    </html>
  );
}
