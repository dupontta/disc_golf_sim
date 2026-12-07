import { asc, eq } from "drizzle-orm";
import { db, ensureDatabaseReady } from "./index";
import { bagItems, discs, playerProfiles } from "./schema";
import type {
  DiscCategory,
  DiscSpec,
  DiscWear,
  Handedness,
  PlayerProfile,
  PowerInputMode,
} from "@/lib/flight-sim/types";
import type { BagDiscInput } from "@/lib/bag-analyzer/types";

export interface CatalogDisc extends DiscSpec {
  pdgaCertNumber: string | null;
  approvalDate: string | null;
  insideRimDiameterCm: number | null;
  rimConfiguration: number | null;
  flightSource: string;
  accentColor: string;
}

export function getAllDiscs(): CatalogDisc[] {
  ensureDatabaseReady();
  const rows = db
    .select()
    .from(discs)
    .orderBy(asc(discs.speed), asc(discs.manufacturer), asc(discs.model))
    .all();

  return rows.map((r) => ({
    id: r.id,
    manufacturer: r.manufacturer,
    model: r.model,
    category: r.category as DiscCategory,
    speed: r.speed,
    glide: r.glide,
    turn: r.turn,
    fade: r.fade,
    maxWeightGrams: r.maxWeightGrams,
    diameterCm: r.diameterCm,
    heightCm: r.heightCm,
    rimDepthCm: r.rimDepthCm,
    rimThicknessCm: r.rimThicknessCm,
    insideRimDiameterCm: r.insideRimDiameterCm,
    rimConfiguration: r.rimConfiguration,
    pdgaCertNumber: r.pdgaCertNumber,
    approvalDate: r.approvalDate,
    flightSource: r.flightSource,
    accentColor: r.accentColor,
  }));
}

export function getDefaultProfile(): PlayerProfile {
  ensureDatabaseReady();
  const row = db
    .select()
    .from(playerProfiles)
    .where(eq(playerProfiles.id, "default"))
    .get();

  if (!row) {
    return {
      handedness: "RH",
      powerInputMode: "distance",
      bhMaxDistanceFt: 300,
      fhMaxDistanceFt: 230,
      bhSpeedMph: 45,
      fhSpeedMph: 38,
      defaultLaunchDeg: 9,
      defaultHyzerDeg: 0,
      defaultNoseDeg: 0,
      fhSpinFactor: 0.4,
    };
  }

  return {
    handedness: (row.handedness === "LH" ? "LH" : "RH") as Handedness,
    powerInputMode: (row.powerInputMode === "mph" ? "mph" : "distance") as PowerInputMode,
    bhMaxDistanceFt: row.bhMaxDistanceFt,
    fhMaxDistanceFt: row.fhMaxDistanceFt,
    bhSpeedMph: row.bhSpeedMph,
    fhSpeedMph: row.fhSpeedMph,
    defaultLaunchDeg: row.defaultLaunchDeg,
    defaultHyzerDeg: row.defaultHyzerDeg,
    defaultNoseDeg: row.defaultNoseDeg,
    fhSpinFactor: row.fhSpinFactor,
  };
}

export function getDefaultBagItems(): Array<
  BagDiscInput & { notes: string | null }
> {
  ensureDatabaseReady();
  const rows = db
    .select({
      item: bagItems,
      disc: discs,
    })
    .from(bagItems)
    .innerJoin(discs, eq(bagItems.discId, discs.id))
    .where(eq(bagItems.profileId, "default"))
    .orderBy(asc(discs.speed), asc(discs.model))
    .all();

  return rows.map(({ item, disc }) => ({
    bagItemId: item.id,
    wear: (item.wear as DiscWear) ?? "new",
    weightGrams: item.weightGrams,
    plastic: item.plastic,
    notes: item.notes,
    disc: {
      id: disc.id,
      manufacturer: disc.manufacturer,
      model: disc.model,
      category: disc.category as DiscCategory,
      speed: disc.speed,
      glide: disc.glide,
      turn: disc.turn,
      fade: disc.fade,
      maxWeightGrams: disc.maxWeightGrams,
      diameterCm: disc.diameterCm,
      heightCm: disc.heightCm,
      rimDepthCm: disc.rimDepthCm,
      rimThicknessCm: disc.rimThicknessCm,
      pdgaCertNumber: disc.pdgaCertNumber,
      accentColor: disc.accentColor,
    },
  }));
}
