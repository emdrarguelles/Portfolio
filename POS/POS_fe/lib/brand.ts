// The shop's name and logos, in one place (decision 0061). Pure (no files).
// The shop's own copy always uses SHOP_BRAND. Only the demo site can show
// another one (its Type of shop, lib/demo-shops.ts); server code asks
// readBrand() (lib/data/demo-shop.ts), which knows which one it is.

export type ShopKind = "laundry" | "cafe" | "restaurant";

export type Brand = {
  /** As on the sign-in page, the bars and the browser tab */
  name: string;
  /** Under the icon on a tablet's home screen: short */
  shortName: string;
  /** In colour, on white (files in public/) */
  logo: string;
  /** Black only, for receipts and claim slips */
  receiptLogo: string;
  /** Which colours (html[data-shop="…"] in app/globals.css) and words (lib/shop-words.ts) to use */
  kind: ShopKind;
  /** The browser's own bar on phones and tablets: --navy-rgb as a hex code */
  themeColor: string;
};

export const SHOP_BRAND: Brand = {
  name: "The Laundry Butler",
  shortName: "Laundry POS",
  logo: "/logo.jpg",
  receiptLogo: "/logo-receipt.jpg",
  kind: "laundry",
  themeColor: "#112448",
};
