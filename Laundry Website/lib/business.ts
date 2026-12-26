// Facts about the shop. Every one is on the updated menu, the brochure or the Google listing
// (checked 26 December 2026). Change a fact here and the whole site follows, Google's details included.

export const business = {
  name: "The Laundry Butler",

  phone: { shown: "0917 320 1822", international: "+639173201822" },

  address: {
    building: "Galleria Residences Tower 1", // the short form, beside the map
    street: "Retail 1, Galleria Residences Tower 1, Osmeña Blvd cor. Industry St",
    city: "Cebu City",
    postalCode: "6000",
    region: "Cebu",
    countryCode: "PH",
  },
  // The shop's pin on Google Maps
  pin: { latitude: 10.3030125, longitude: 123.91125 },

  hours: { opens: "08:00", closes: "20:00", days: "Monday to Sunday", shown: "8:00 AM to 8:00 PM" },

  links: {
    messenger: "https://m.me/thelaundrybutlerinc",
    // WhatsApp and Viber open a chat with the shop's own number
    whatsapp: "https://wa.me/639173201822",
    viber: "viber://chat?number=%2B639173201822",
    facebook: "https://www.facebook.com/thelaundrybutlerinc",
    // The number is Google's own id for the shop, so the link always opens the right listing
    googleListing: "https://www.google.com/maps?cid=11295999712851005247",
    map: "https://www.google.com/maps?cid=11295999712851005247&z=17&output=embed",
    directions: "https://www.google.com/maps/dir/?api=1&destination=10.3030125,123.91125",
  },
} as const;

export const callLink = `tel:${business.phone.international}`;
