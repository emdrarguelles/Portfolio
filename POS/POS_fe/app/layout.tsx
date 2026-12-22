// Root layout (server). Every page in the app is rendered inside this.
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { connection } from "next/server";
import DemoBanner from "@/components/demo/DemoBanner";
import ShopWordsProvider from "@/components/shop/ShopWords";
import { readBrand } from "@/lib/data/demo-shop";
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

// The shop's name; on the demo site, the name of the type of shop it shows
export async function generateMetadata(): Promise<Metadata> {
  const { name } = await readBrand();
  return {
    title: { default: `${name} POS`, template: `%s | ${name}` },
    description: `Point of sale for ${name}`,
  };
}

export async function generateViewport(): Promise<Viewport> {
  return {
    width: "device-width",
    initialScale: 1,
    // The tablet's keyboard makes the page shorter instead of lying over it
    interactiveWidget: "resizes-content",
    themeColor: (await readBrand()).themeColor,
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The demo's shop can change at any time: never keep a page made at build time
  if (isDemoEnv(process.env)) await connection();
  const { kind } = await readBrand();

  return (
    // data-shop picks the colours (globals.css); ShopWordsProvider the words
    <html lang="en" data-shop={kind} className={`${outfit.variable} ${ptSerif.variable}`}>
      <body>
        <ShopWordsProvider kind={kind}>{children}</ShopWordsProvider>
        {/* Demo site only (DEMO_MODE=1 on the server) */}
        {isDemoEnv(process.env) && <DemoBanner />}
      </body>
    </html>
  );
}
