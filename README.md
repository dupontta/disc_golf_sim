# FlightLab 🥏

A disc golf flight simulator and bag analyzer built in TypeScript.

I built this as a side project to scratch a disc golf itch *and* get my hands dirty with Next.js App Router, SQLite/Drizzle, and a bit of flight math (without going full aerospace PhD).

## What it does

- **2D Throw Simulator (`/`)**
  - Pick a PDGA-approved disc and see how it *actually* flies for **your** arm instead of a touring pro's.
  - Supports **Righty / Lefty**, **Backhand / Forehand**, and **Both overlaid** with separate BH and FH power sliders.
  - **Two ways to dial in power:**
    - **Distance (ft):** Just slide how far you throw.
    - **TechDisc (MPH):** Plug in your launch speed, optional spin (`RPM`), launch angle (default `9°`), hyzer angle, and nose angle.
  - Toggle disc wear (`new`, `seasoned`, `beat-in`) to see why that beat-up midrange keeps drifting right instead of fading back.
- **Bag Analyzer (`/bag`)**
  - Add the discs in your bag and see where your actual gaps or overlaps are—adjusted for your BH and FH power.
  - Shows a **5×3 Effective Stability Matrix**, **BH + FH Fairway Coverage** (Finish Left / Straight / Right), overlap alerts, and disc recommendations you can preview right over your bag chart.
- **PDGA Disc Catalog (`/discs`)**
  - Browse discs with their PDGA physical specs (rim width, rim depth, diameter, max weight, cert #) plus custom SVG disc & rim cross-section previews.
  - Includes `npm run sync:pdga` to pull the official PDGA Approved Discs CSV and match flight numbers from the DiscIt API.

## Tech Stack

- **Next.js 16 (App Router)** + **React 19** + **TypeScript**
- **Tailwind CSS** + **Lucide Icons**
- **SQLite** (`better-sqlite3`) + **Drizzle ORM** (zero-config `./local.db` for local dev)
- **Node `node:test`** via `tsx` for unit tests

## Running it locally

```bash
npm install
npm run dev
```

Head to [http://localhost:3000](http://localhost:3000). The SQLite database (`./local.db`) initializes and seeds itself automatically on first load with 45 starter discs and a sample bag.

### Handy scripts

- `npm run dev` — Run the dev server
- `npm test` — Run unit tests (`src/lib/**/*.test.ts`)
- `npm run lint` — Run ESLint
- `npm run build` — Production build + TypeScript check
- `npm run sync:pdga` — Pull the full PDGA approved CSV + DiscIt flight numbers (or pass `-- --file=./your.csv`)

## Notes on the math

Instead of full 3D fluid dynamics, the simulator uses a 60-step 2D roll-physics loop (high-speed turn rolls the disc one way, drag slows it down, low-speed fade rolls it back—giving realistic S-curves). Spin ratios, nose-angle dropoff, and launch-angle carry curves were calibrated against ~12,000+ TechDisc tournament throws.

## Project layout

- `src/lib/flight-sim/` — Pure TS flight simulator & tests
- `src/lib/bag-analyzer/` — Bag matrix, overlap detection & recommender
- `src/lib/pdga-sync/` — PDGA CSV parser & spec-based flight estimator
- `src/db/` — Drizzle schema, local SQLite setup & seed data
- `src/app/` — Next.js pages (`/`, `/bag`, `/discs`) and `/api/*` routes
- `src/components/` — Interactive UI & SVG flight charts
- `scripts/sync-pdga.ts` — Weekly PDGA catalog sync script
