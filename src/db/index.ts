import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { sql } from "drizzle-orm";
import * as schema from "./schema";
import { DEFAULT_STARTER_BAG, SEED_DISCS } from "./seed-data";

const globalForDb = globalThis as unknown as {
  sqlite?: Database.Database;
  dbInitialized?: boolean;
};

const sqlite = globalForDb.sqlite ?? new Database("./local.db");
if (!globalForDb.sqlite) {
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  globalForDb.sqlite = sqlite;
}

export const db = drizzle(sqlite, { schema });

/**
 * Ensures tables exist and seeds initial PDGA discs + default profile/bag on first run.
 * Using CREATE TABLE IF NOT EXISTS keeps zero-config local dev smooth alongside `npm run db:push`.
 */
export function ensureDatabaseReady(): void {
  if (globalForDb.dbInitialized) return;

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS discs (
      id TEXT PRIMARY KEY,
      manufacturer TEXT NOT NULL,
      model TEXT NOT NULL,
      category TEXT NOT NULL,
      pdga_cert_number TEXT,
      approval_date TEXT,
      max_weight_grams REAL,
      diameter_cm REAL,
      height_cm REAL,
      rim_depth_cm REAL,
      rim_thickness_cm REAL,
      inside_rim_diameter_cm REAL,
      rim_configuration REAL,
      speed REAL NOT NULL,
      glide REAL NOT NULL,
      turn REAL NOT NULL,
      fade REAL NOT NULL,
      flight_source TEXT NOT NULL DEFAULT 'curated',
      accent_color TEXT NOT NULL DEFAULT '#0ea5e9',
      image_url TEXT,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS player_profiles (
      id TEXT PRIMARY KEY,
      handedness TEXT NOT NULL DEFAULT 'RH',
      power_input_mode TEXT NOT NULL DEFAULT 'distance',
      bh_max_distance_ft INTEGER NOT NULL DEFAULT 300,
      fh_max_distance_ft INTEGER NOT NULL DEFAULT 230,
      bh_speed_mph REAL NOT NULL DEFAULT 45,
      fh_speed_mph REAL NOT NULL DEFAULT 38,
      default_launch_deg REAL NOT NULL DEFAULT 9,
      default_hyzer_deg REAL NOT NULL DEFAULT 0,
      default_nose_deg REAL NOT NULL DEFAULT 0,
      fh_spin_factor REAL NOT NULL DEFAULT 0.4,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bag_items (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES player_profiles(id) ON DELETE CASCADE,
      disc_id TEXT NOT NULL REFERENCES discs(id) ON DELETE CASCADE,
      wear TEXT NOT NULL DEFAULT 'new',
      weight_grams INTEGER,
      plastic TEXT,
      notes TEXT,
      created_at INTEGER NOT NULL
    );
  `);

  // Safe incremental column migrations for pre-existing local.db files
  const profileCols = sqlite
    .prepare("PRAGMA table_info(player_profiles)")
    .all() as Array<{ name: string }>;
  const colNames = new Set(profileCols.map((c) => c.name));
  if (!colNames.has("power_input_mode")) {
    sqlite.exec("ALTER TABLE player_profiles ADD COLUMN power_input_mode TEXT NOT NULL DEFAULT 'distance';");
  }
  if (!colNames.has("bh_speed_mph")) {
    sqlite.exec("ALTER TABLE player_profiles ADD COLUMN bh_speed_mph REAL NOT NULL DEFAULT 45;");
  }
  if (!colNames.has("fh_speed_mph")) {
    sqlite.exec("ALTER TABLE player_profiles ADD COLUMN fh_speed_mph REAL NOT NULL DEFAULT 38;");
  }
  if (!colNames.has("default_launch_deg")) {
    sqlite.exec("ALTER TABLE player_profiles ADD COLUMN default_launch_deg REAL NOT NULL DEFAULT 9;");
  }

  const countRow = db
    .select({ count: sql<number>`count(*)` })
    .from(schema.discs)
    .get();

  const now = new Date();

  if (!countRow || countRow.count === 0) {
    db.insert(schema.discs)
      .values(
        SEED_DISCS.map((d) => ({
          ...d,
          flightSource: "curated",
          imageUrl: null,
          updatedAt: now,
        }))
      )
      .onConflictDoNothing()
      .run();
  }

  const profileRow = db
    .select({ id: schema.playerProfiles.id })
    .from(schema.playerProfiles)
    .get();

  if (!profileRow) {
    db.insert(schema.playerProfiles)
      .values({
        id: "default",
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
        updatedAt: now,
      })
      .run();

    db.insert(schema.bagItems)
      .values(
        DEFAULT_STARTER_BAG.map((item, idx) => ({
          id: `starter-${idx + 1}`,
          profileId: "default",
          discId: item.discId,
          wear: item.wear,
          weightGrams: item.weightGrams,
          plastic: item.plastic,
          notes: null,
          createdAt: now,
        }))
      )
      .onConflictDoNothing()
      .run();
  }

  globalForDb.dbInitialized = true;
}
