import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const discs = sqliteTable("discs", {
  id: text("id").primaryKey(), // slug e.g. "discraft-luna"
  manufacturer: text("manufacturer").notNull(),
  model: text("model").notNull(),
  category: text("category").notNull(), // Putter | Midrange | Fairway Driver | Control Driver | Distance Driver
  pdgaCertNumber: text("pdga_cert_number"),
  approvalDate: text("approval_date"),

  // Official PDGA physical specs
  maxWeightGrams: real("max_weight_grams"),
  diameterCm: real("diameter_cm"),
  heightCm: real("height_cm"),
  rimDepthCm: real("rim_depth_cm"),
  rimThicknessCm: real("rim_thickness_cm"),
  insideRimDiameterCm: real("inside_rim_diameter_cm"),
  rimConfiguration: real("rim_configuration"),

  // Flight ratings
  speed: real("speed").notNull(),
  glide: real("glide").notNull(),
  turn: real("turn").notNull(),
  fade: real("fade").notNull(),
  flightSource: text("flight_source").notNull().default("curated"), // curated | discit | estimated

  accentColor: text("accent_color").notNull().default("#0ea5e9"),
  imageUrl: text("image_url"),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const playerProfiles = sqliteTable("player_profiles", {
  id: text("id").primaryKey(), // "default" for single-user local mode
  handedness: text("handedness").notNull().default("RH"), // RH | LH
  powerInputMode: text("power_input_mode").notNull().default("distance"), // distance | mph
  bhMaxDistanceFt: integer("bh_max_distance_ft").notNull().default(300),
  fhMaxDistanceFt: integer("fh_max_distance_ft").notNull().default(230),
  bhSpeedMph: real("bh_speed_mph").notNull().default(45),
  fhSpeedMph: real("fh_speed_mph").notNull().default(38),
  defaultLaunchDeg: real("default_launch_deg").notNull().default(9),
  defaultHyzerDeg: real("default_hyzer_deg").notNull().default(0),
  defaultNoseDeg: real("default_nose_deg").notNull().default(0),
  fhSpinFactor: real("fh_spin_factor").notNull().default(0.4),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const bagItems = sqliteTable("bag_items", {
  id: text("id").primaryKey(),
  profileId: text("profile_id")
    .notNull()
    .references(() => playerProfiles.id, { onDelete: "cascade" }),
  discId: text("disc_id")
    .notNull()
    .references(() => discs.id, { onDelete: "cascade" }),
  wear: text("wear").notNull().default("new"), // new | seasoned | beat-in
  weightGrams: integer("weight_grams"),
  plastic: text("plastic"),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export type DiscRow = typeof discs.$inferSelect;
export type PlayerProfileRow = typeof playerProfiles.$inferSelect;
export type BagItemRow = typeof bagItems.$inferSelect;
