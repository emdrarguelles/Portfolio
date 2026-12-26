import type { MetadataRoute } from "next";
import { siteIsLive, siteUrl } from "@/lib/site";

export const dynamic = "force-static"; // written once, when the site is built

// Served at /robots.txt. A preview stays readable on purpose: Google has to open the page
// to see its "don't list this" tag (app/layout.tsx).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    ...(siteIsLive && { sitemap: `${siteUrl}/sitemap.xml` }),
  };
}
