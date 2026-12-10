export type Handedness = "RH" | "LH";
export type ThrowType = "BH" | "FH";
export type PowerInputMode = "distance" | "mph";
export type DiscWear = "new" | "seasoned" | "beat-in";
export type DiscCategory =
  | "Putter"
  | "Midrange"
  | "Fairway Driver"
  | "Control Driver"
  | "Distance Driver";

export interface DiscSpec {
  id: string;
  manufacturer: string;
  model: string;
  category: DiscCategory;
  speed: number; // 1 - 15
  glide: number; // 1 - 7
  turn: number; // -5 - +2
  fade: number; // 0 - 6
  maxWeightGrams?: number | null;
  diameterCm?: number | null;
  heightCm?: number | null;
  rimDepthCm?: number | null;
  rimThicknessCm?: number | null;
  pdgaCertNumber?: string | null;
  accentColor?: string | null;
}

export interface PlayerProfile {
  handedness: Handedness;
  powerInputMode: PowerInputMode;
  bhMaxDistanceFt: number;
  fhMaxDistanceFt: number;
  bhSpeedMph: number;
  fhSpeedMph: number;
  defaultLaunchDeg: number; // ideal distance ~8-10 deg, default 9
  defaultHyzerDeg: number;
  defaultNoseDeg: number;
  fhSpinFactor: number; // 0.0 (cleanest spin) to 1.0 (heavy torque/OAT), default 0.4
}

export interface ThrowInput {
  handedness: Handedness;
  throwType: ThrowType;
  powerInputMode?: PowerInputMode;
  maxDistanceFt?: number; // used when powerInputMode === "distance" (default)
  speedMph?: number; // used when powerInputMode === "mph"
  spinRpm?: number; // optional TechDisc spin RPM; defaults to empirical BH/FH rpm/mph ratio
  launchAngleDeg?: number; // vertical launch angle off ground, default 9°
  hyzerAngleDeg?: number; // + = hyzer, 0 = flat, - = anhyzer
  noseAngleDeg?: number; // + = nose up, 0 = flat, - = nose down
  wear?: DiscWear;
  fhSpinFactor?: number; // 0..1, overrides default 0.4 for FH when spinRpm isn't specified
  windMph?: number; // optional (0–25 mph; direction set by windAngleDeg)
  windAngleDeg?: number; // optional (0 = headwind, 90 = blowing L->R / from left, 180 = tailwind, 270 = blowing R->L / from right)
  weightGrams?: number | null; // optional override for disc weight (defaults to disc spec maxWeightGrams)
}

export type NormalizedThrowInput = {
  [K in keyof ThrowInput]-?: NonNullable<ThrowInput[K]>;
};

export interface Point2D {
  xFt: number; // + = right of teepad, - = left of teepad
  yFt: number; // + = downrange toward target
}

export interface FlightPoint extends Point2D {
  t: number; // 0..1 normalized flight progress
  rollDeg: number; // disc bank angle (+ = hyzer tilt, - = anhyzer/turn tilt)
  speedRatio: number; // remaining airspeed fraction (1.0 -> ~0.35)
}

export interface EffectiveRatings {
  effectiveArmSpeed: number; // calm-air arm speed rating from throw power
  effectiveAirSpeed: number; // apparent airspeed rating including headwind/tailwind
  estimatedMph: number;
  spinRpm: number;
  rpmPerMph: number;
  speedDelta: number; // effectiveAirSpeed - disc.speed
  effectiveTurn: number;
  effectiveFade: number;
  netStability: number; // effectiveTurn + effectiveFade
  directionSign: 1 | -1; // +1: RHBH/LHFH (turn right, fade left); -1: LHBH/RHFH
  powerAssessment: "underpowered" | "matched" | "overpowered";
  weightDelta: number; // disc weight minus spec maxWeightGrams (negative = heavier than spec)
}

export interface PhysicsSummary {
  dragDecayK: number;
  peakTurnFt: number;
  peakTurnAtDownrangeFt: number;
  maxRollTurnDeg: number;
  finalRollFadeDeg: number;
  launchAngleDeg: number;
}

export interface SimulatedFlight {
  discId: string;
  input: Required<ThrowInput>;
  effective: EffectiveRatings;
  physics: PhysicsSummary;
  points: FlightPoint[];
  landing: Point2D;
  totalDistanceFt: number; // Euclidean distance from teepad (0,0) to landing
  maxTurnOffsetFt: number; // Peak lateral drift in the turn direction (>= 0)
  maxFadeOffsetFt: number; // Peak lateral drift in the fade direction (>= 0)
  finishDirection: "left" | "straight" | "right";
}
