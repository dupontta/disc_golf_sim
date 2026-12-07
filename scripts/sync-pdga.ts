/**
 * Weekly PDGA Disc Registry Sync Script
 *
 * Usage:
 *   npm run sync:pdga                 # Fetch live PDGA CSV + DiscIt flight numbers
 *   npm run sync:pdga -- --file=./pdga-approved-discs.csv
 *
 * Designed to run via GitHub Actions cron or local scheduler once a week.
 */
import fs from "node:fs";
import path from "node:path";
import { db, ensureDatabaseReady } from "../src/db";
import { discs } from "../src/db/schema";
import { parsePdgaCsv } from "../src/lib/pdga-sync/csv-parser";
import {
  categoryFromSpeed,
  estimateFlightFromSpecs,
  normalizeDiscKey,
  slugifyDiscId,
} from "../src/lib/pdga-sync/flight-estimator";

interface DiscItItem {
  name: string;
  brand: string;
  speed: string;
  glide: string;
  turn: string;
  fade: string;
}

const PDGA_CSV_URL =
  "https://www.pdga.com/technical-standards/approved-disc-golf-discs/export";
const DISCIT_API_URL = "https://discit-api.fly.dev/disc";

const BRAND_COLORS = [
  "#06b6d4",
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#ef4444",
  "#14b8a6",
];

function colorForBrand(brand: string): string {
  let hash = 0;
  for (let i = 0; i < brand.length; i++) {
    hash = (hash * 31 + brand.charCodeAt(i)) >>> 0;
  }
  return BRAND_COLORS[hash % BRAND_COLORS.length];
}

async function loadCsvText(fileArg?: string): Promise<string> {
  if (fileArg) {
    const resolved = path.resolve(process.cwd(), fileArg);
    console.log(`Reading local PDGA CSV from ${resolved}...`);
    return fs.readFileSync(resolved, "utf8");
  }

  console.log(`Fetching PDGA approved discs CSV from ${PDGA_CSV_URL}...`);
  const res = await fetch(PDGA_CSV_URL, {
    headers: { "User-Agent": "DiscGolfFlightLab/1.0" },
  });
  if (!res.ok) {
    throw new Error(
      `Failed to fetch PDGA CSV (${res.status}). Download manually from pdga.com and pass --file=./path.csv`
    );
  }
  return res.text();
}

async function fetchDiscItMap(): Promise<Map<string, DiscItItem>> {
  const map = new Map<string, DiscItItem>();
  try {
    console.log(`Fetching flight ratings from ${DISCIT_API_URL}...`);
    const res = await fetch(DISCIT_API_URL);
    if (!res.ok) return map;
    const items = (await res.json()) as DiscItItem[];
    for (const item of items) {
      map.set(normalizeDiscKey(item.brand, item.name), item);
    }
    console.log(`Loaded ${map.size} flight-number records from DiscIt API.`);
  } catch (err) {
    console.warn("Could not reach DiscIt API; falling back to spec estimation.", err);
  }
  return map;
}

async function main() {
  ensureDatabaseReady();

  const fileFlag = process.argv.find((a) => a.startsWith("--file="));
  const fileArg = fileFlag ? fileFlag.split("=")[1] : undefined;

  const csvText = await loadCsvText(fileArg);
  const pdgaRecords = parsePdgaCsv(csvText);
  console.log(`Parsed ${pdgaRecords.length} PDGA records.`);

  const discItMap = await fetchDiscItMap();
  const now = new Date();
  let matchedCount = 0;
  let estimatedCount = 0;

  for (const rec of pdgaRecords) {
    const id = slugifyDiscId(rec.manufacturer, rec.model);
    const key = normalizeDiscKey(rec.manufacturer, rec.model);
    const match = discItMap.get(key);

    let speed: number;
    let glide: number;
    let turn: number;
    let fade: number;
    let category: string;
    let flightSource: string;

    if (match) {
      speed = Number.parseFloat(match.speed) || 5;
      glide = Number.parseFloat(match.glide) || 4;
      turn = Number.parseFloat(match.turn) || 0;
      fade = Number.parseFloat(match.fade) || 1;
      category = categoryFromSpeed(speed);
      flightSource = "discit";
      matchedCount++;
    } else {
      const est = estimateFlightFromSpecs(rec);
      speed = est.speed;
      glide = est.glide;
      turn = est.turn;
      fade = est.fade;
      category = est.category;
      flightSource = "estimated";
      estimatedCount++;
    }

    db.insert(discs)
      .values({
        id,
        manufacturer: rec.manufacturer,
        model: rec.model,
        category,
        pdgaCertNumber: rec.pdgaCertNumber,
        approvalDate: rec.approvalDate,
        maxWeightGrams: rec.maxWeightGrams,
        diameterCm: rec.diameterCm,
        heightCm: rec.heightCm,
        rimDepthCm: rec.rimDepthCm,
        rimThicknessCm: rec.rimThicknessCm,
        insideRimDiameterCm: rec.insideRimDiameterCm,
        rimConfiguration: rec.rimConfiguration,
        speed,
        glide,
        turn,
        fade,
        flightSource,
        accentColor: colorForBrand(rec.manufacturer),
        imageUrl: null,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: discs.id,
        set: {
          pdgaCertNumber: rec.pdgaCertNumber,
          approvalDate: rec.approvalDate,
          maxWeightGrams: rec.maxWeightGrams,
          diameterCm: rec.diameterCm,
          heightCm: rec.heightCm,
          rimDepthCm: rec.rimDepthCm,
          rimThicknessCm: rec.rimThicknessCm,
          insideRimDiameterCm: rec.insideRimDiameterCm,
          rimConfiguration: rec.rimConfiguration,
          updatedAt: now,
        },
      })
      .run();
  }

  console.log(
    `Sync complete: ${pdgaRecords.length} discs processed (${matchedCount} matched via DiscIt, ${estimatedCount} estimated from PDGA specs).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
