// The site's address and whether Google may list it. Settings are explained in .env.example.

const ownAddress = "https://thelaundrybutlerinc.com";

/** While developing, links stay on this computer */
const usualAddress = process.env.NODE_ENV === "production" ? ownAddress : "http://localhost:3100";

export const siteIsLive = process.env.SITE_LIVE === "true";

export const siteUrl = (process.env.SITE_URL || usualAddress).replace(/\/+$/, "");

if (siteIsLive && !siteUrl.startsWith("https://")) {
  throw new Error("SITE_LIVE is true, so the site's address must start with https://");
}
