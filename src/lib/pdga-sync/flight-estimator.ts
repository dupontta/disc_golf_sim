import { clamp } from "../flight-sim/engine";
import type { DiscCategory } from "../flight-sim/types";
import type { ParsedPdgaRecord } from "./csv-parser";

export function normalizeDiscKey(manufacturer: string, model: string): string {
  const cleanMfg = manufacturer
    .toLowerCase()
    .replace(/\b(discs|disc golf|inc|llc|co|ltd)\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  const cleanModel = model
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return `${cleanMfg}::${cleanModel}`;
}

export function slugifyDiscId(manufacturer: string, model: string): string {
  return `${manufacturer}-${model}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function categoryFromSpeed(speed: number): DiscCategory {
  if (speed <= 3.5) return "Putter";
  if (speed <= 5.5) return "Midrange";
  if (speed <= 8.5) return "Fairway Driver";
  if (speed <= 10.5) return "Control Driver";
  return "Distance Driver";
}

/**
 * Estimates baseline flight numbers from official PDGA physical dimensions
 * when a newly approved disc isn't yet listed in a flight-number dataset.
 *
 * Physical correlations:
 *  - Rim thickness (cm) correlates strongly with Speed (0.9cm ≈ Speed 2, 2.3cm ≈ Speed 12-13)
 *  - Lower rim configuration rating & thinner profile correlate with higher Fade / stability
 *  - Deeper rim / taller dome relative to rim width increases Glide
 */
export function estimateFlightFromSpecs(rec: ParsedPdgaRecord): {
  speed: number;
  glide: number;
  turn: number;
  fade: number;
  category: DiscCategory;
} {
  const rim = rec.rimThicknessCm ?? 1.4;
  // Rough linear mapping: 1.0 cm -> Speed 2.5, 2.3 cm -> Speed 12.5
  const speed = Math.round(clamp((rim - 0.7) * 7.7, 1, 14));

  const height = rec.heightCm ?? 1.7;
  const glide = Math.round(clamp(3 + (height - 1.5) * 3.5, 1, 6));

  // PDGA Rim Configuration tends to be higher (45-55) for blunt/neutral discs
  // and lower (26-36) for sharp-winged/overstable drivers.
  const rimCfg = rec.rimConfiguration ?? 36;
  const expectedCfgForSpeed = 52 - speed * 1.9;
  const cfgDelta = rimCfg - expectedCfgForSpeed;

  const turn = Math.round(clamp(-1 - cfgDelta * 0.12, -4, 1) * 2) / 2;
  const fade = Math.round(clamp(2 - cfgDelta * 0.1, 0, 5) * 2) / 2;

  return {
    speed,
    glide,
    turn,
    fade,
    category: categoryFromSpeed(speed),
  };
}
