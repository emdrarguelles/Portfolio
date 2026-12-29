# The Laundry Butler website

The public website of The Laundry Butler, a laundry shop in Cebu City. One page, in the order of the
shop's printed brochure. Next.js (App Router), React, TypeScript and CSS Modules.

**Live site:** [thelaundrybutlerinc.com](https://thelaundrybutlerinc.com)

![The top of the page: the shop's photo, the call and message buttons, and the Google rating](screenshots/home.png)

## Screenshots

| About us: a washing machine that spins                            | Why us: napkins that unfold                             |
| ----------------------------------------------------------------- | ------------------------------------------------------- |
| ![About us, inside a washing machine door](screenshots/about.png) | ![Why us, with one napkin open](screenshots/why-us.png) |

| Prices                                    | Things to do while you wait                  |
| ----------------------------------------- | -------------------------------------------- |
| ![The price list](screenshots/prices.png) | ![The map of the block](screenshots/map.png) |

On a phone:

<img src="screenshots/phone-home.png" alt="The top of the page on a phone" width="260"> <img src="screenshots/phone-about.png" alt="About us on a phone" width="260"> <img src="screenshots/phone-map.png" alt="The map on a phone" width="260">

## Lighthouse scores

Google's test of the live site on 29 December 2026 ([full report](https://pagespeed.web.dev/analysis/https-thelaundrybutlerinc-com/f8w8v13vf2xmf4i69crj03?form_factor=mobile)).
The phone's Performance score moves between 98 and 100 from one run to the next.

**Phone**

<img src="screenshots/lighthouse-phone.png" alt="Phone: Performance 100, Accessibility 100, Best Practices 100, SEO 100" width="512">

**Laptop**

<img src="screenshots/lighthouse-laptop.png" alt="Laptop: Performance 100, Accessibility 100, Best Practices 100, SEO 100" width="512">

## Run it

```bash
cd "Laundry Website"
npm install
npm run dev        # http://localhost:3100
```

Before a pull request: `npm run format`, `npm run typecheck`, `npm run lint`, `npm run build`.

## Change something

| To change                       | Open                                    |
| ------------------------------- | --------------------------------------- |
| A service or price              | `lib/catalog.ts`                        |
| Phone, address, hours or links  | `lib/business.ts`                       |
| A question and its answer       | `lib/questions.ts`                      |
| Things to do while you wait     | `lib/nearby.ts`                         |
| The title and text Google shows | `app/layout.tsx`                        |
| The picture shown when shared   | `app/opengraph-image.png` (1200 by 630) |

The share picture, the Google description and some sentences also contain the hours and the services as
plain text. If those change, search the folder for the old words.

## Things to do while you wait

A map of our block. `lib/nearby.ts` holds the words, and `lib/block-map.ts` says where each building is.

- Places have plain names, such as "Hotel". Before using a business's own name, logo, or offers, ask its owner, and mark
  the entry `draft: true` until they agree.
- Drafts are left out when `SITE_LIVE` is `true`. With nothing to show, the whole section is hidden.
- One with an `ends` date comes down by itself after that day.

The map itself is drawn by `scripts/make-map.mjs` from the sprites in `assets/map/`. After changing a building there,
run `npm run map`, then move its place in `lib/block-map.ts` too. The opening doors and the people in front are
pictures of their own, and the same command makes them.

## Photos

Put the photo in `public/`, add it with its widths to `lib/photo-sizes.json`, then run `npm run photos`. That makes the
smaller copies in `public/photos/`, so a phone doesn't download a laptop's photo.

## Put it online

`npm run build` writes the whole site as plain files into `out/`. Cloudflare serves that folder (`wrangler.jsonc`), with
the caching rules in `public/_headers`.

In Cloudflare, the project's root directory is `Laundry Website`, the build command `npm run build` and the deploy command
`npx wrangler deploy`.

Until the build variable `SITE_LIVE` is `true`, every page asks search engines not to list it, so a test address stays
out of Google. The settings are explained in `.env.example`.

## Later: the backend, sign-in and pick-up orders

None of this is built yet.

- **Prices from the backend:** change the inside of `getCatalog()` in `lib/catalog.ts` to a `fetch`. The page
  already waits for it, so no component changes.
- **Customer sign-in:** a new page in `app/account/`, linked at the end of the menu in `components/SiteMenu.tsx`.
- **Pick-up orders:** a new page in `app/order/`, linked from `components/WaysToWash.tsx`. The shop picks up only at
  Galleria Residences Cebu and Summit Galleria Cebu, so the form must ask for one of those.

## Licenses

The Outfit font is under the SIL Open Font License (`assets/fonts/Outfit-OFL.txt`). The logo and the shop
photos belong to The Laundry Butler. The map’s sprites are listed in
`assets/map/credits.txt`, and its layout is based on data © OpenStreetMap contributors (ODbL).
