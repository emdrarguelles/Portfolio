import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-static"; // written once, when the site is built

// Served at /sitemap.xml: the list of pages for search engines. Add a line for each new public page.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: siteUrl }];
}
