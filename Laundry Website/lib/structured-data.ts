import { business } from "./business";
import type { Catalog } from "./catalog";
import { siteUrl } from "./site";

/**
 * The shop's details in the format search engines read (schema.org, "JSON-LD").
 * Nobody sees it on the page. No star rating here: Google's rules don't let a business mark up its own.
 */
export function getStructuredData(catalog: Catalog) {
  const { address, pin, hours } = business;

  return {
    "@context": "https://schema.org",
    "@type": "DryCleaningOrLaundry",
    "@id": `${siteUrl}/#shop`,
    name: business.name,
    url: siteUrl,
    logo: `${siteUrl}/logo.webp`,
    image: `${siteUrl}/shop-inside.jpg`,
    telephone: business.phone.international,
    address: {
      "@type": "PostalAddress",
      streetAddress: address.street,
      addressLocality: address.city,
      addressRegion: address.region,
      postalCode: address.postalCode,
      addressCountry: address.countryCode,
    },
    geo: { "@type": "GeoCoordinates", ...pin },
    hasMap: business.links.googleListing,
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
      opens: hours.opens,
      closes: hours.closes,
    },
    sameAs: [business.links.facebook],
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Laundry services",
      itemListElement: catalog.services.map((service) => ({
        "@type": "Offer",
        itemOffered: { "@type": "Service", name: service.name },
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: service.price,
          priceCurrency: "PHP",
          unitText: service.per,
        },
      })),
    },
  };
}
