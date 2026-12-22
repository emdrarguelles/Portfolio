# Demo site on Railway

A copy of the POS on the internet with **made-up data**, for trying things
out. It never touches the shop's real data: the real `data/` folder is
git-ignored and never uploaded, and the demo keeps its own data on a
Railway volume.

What the demo does differently (only when `DEMO_MODE=1` is set):

- A strip along the bottom of every page: "Demo: made-up data, nothing
  here is real."
- On its first start it fills itself with sample data (`lib/demo.ts`):
  5 staff, 2 branches, Business Details, the sample items, 5 products
  with stock and Low at, Link Add-ons.
- On top of that, about two months of made-up days up to today
  (`lib/demo-history.ts`; what each type of shop sells and
  spends: `lib/demo-stories.ts`): sales, refunds, customers, parked orders, Cash
  Drawer, requests, stock, schedules, time records, payroll and expenses.
  Phone numbers all start with 0900 000 or 0900 111, so nobody real gets
  called.
- **Settings → Demo → Reset demo data** (Super Admin) deletes everything
  in the demo and starts it over as the **Type of shop** picked: Laundry,
  Cafe (The Coffee Butler) or Restaurant (The Hungry Butler), each with its
  own name, logo, menu and products (`lib/demo-shops.ts`). It starts with **Test data** (dates counted from
  that day) or **Empty** (only the staff, branches, items and products). Everyone is signed out. A demo set up before the test data
  existed needs this once to get it.

## Set it up (once)

Railway's screens change from time to time; the names below may be worded
a little differently.

1. Sign up at railway.com (GitHub sign-in is easiest) and pick a plan that
   allows volumes.
2. **New Project → Deploy from GitHub repo →** pick the `Portfolio` repo.
3. Open the new service → **Settings**:
   - **Root Directory:** `POS/POS_fe`
   - Build and start: leave Railway's defaults for Next.js
     (`npm run build`, then `npm start`). Node 20 or newer is set in
     `package.json`.
   - Optional **Watch Paths:** `POS/POS_fe/**`, so changes elsewhere in
     the repo don't rebuild the demo.
4. **Add a volume** to the service (right-click the service → Attach
   volume, or the service's Volumes section). **Mount path:** `/data`
5. Service → **Variables**, add:
   - `DEMO_MODE` = `1`
   - `DATA_DIR` = `/data` (without its own folder the demo refuses to set up
     or reset, so it can never delete the shop's real data)
   - `DEMO_PIN` = a 4-digit PIN not starting with 0. Everyone in the demo
     signs in with it. Choose one that isn't any real PIN; share it only
     with the people trying the demo.
6. Service → **Settings → Networking → Generate Domain.** That link is the
   demo. If it asks for a port, enter the one the logs show after
   `next start` (`Local: http://localhost:8080` means **8080**, not
   3000). Railway picks the port itself. If the link says "Application
   failed to respond", edit the domain and fix the port.
7. Railway builds and starts it. In the service's logs you should see
   `Demo set up as Laundry: 5 staff (alex, bea, carlo, dina, eli), 2 branches, 5 products; …`
   If it says `DEMO_PIN …` instead, fix the variable and redeploy. If a
   build fails at "Railpack failed to prepare the build", redeploy once
   before looking further (it went through on the second try).

## Signing in

| Username | Who | Role |
|---|---|---|
| `alex` | Alex Admin | Super Admin (for you) |
| `bea` | Bea Admin | Super Admin (for the other admin) |
| `carlo` | Carlo Supervisor | Branch Supervisor, Demo Branch North |
| `dina` | Dina Attendant | Laundry Attendant, Demo Branch North |
| `eli` | Eli Attendant | Laundry Attendant, Demo Branch South |

In the cafe and restaurant, a Laundry Attendant is called Attendant.
All use the `DEMO_PIN`. First thing on each device: a Super Admin picks
that device's branch in **Settings → Branches** (each tablet or browser
picks its own), then the Register works.

## Updating it

Every push to GitHub rebuilds the demo with the latest code. The data on
the volume stays. Use **Reset demo data** to start fresh.

## Turning it off

Remove the service (or the project) on Railway. Nothing else depends on it.
