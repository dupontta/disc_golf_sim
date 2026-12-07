import type {
  DiscSpec,
  DiscWear,
  PlayerProfile,
  SimulatedFlight,
  ThrowType,
} from "../flight-sim/types";

export type AnalysisMode = "BH" | "FH" | "COMBINED";

export type SpeedTier =
  | "putter"
  | "midrange"
  | "fairway"
  | "control"
  | "distance";

export type StabilityBucket = "understable" | "neutral" | "overstable";

export type DistanceBand = "short" | "medium" | "long";
export type FinishLane = "left" | "straight" | "right";

export interface BagDiscInput {
  bagItemId: string;
  disc: DiscSpec;
  wear: DiscWear;
  weightGrams?: number | null;
  plastic?: string | null;
}

export interface EvaluatedBagDisc {
  bagItemId: string;
  disc: DiscSpec;
  wear: DiscWear;
  speedTier: SpeedTier;
  bhFlight: SimulatedFlight;
  fhFlight: SimulatedFlight;
  primaryFlight: SimulatedFlight;
  effectiveBucket: StabilityBucket;
}

export interface MatrixCell {
  speedTier: SpeedTier;
  stability: StabilityBucket;
  discs: EvaluatedBagDisc[];
  isCoreForPower: boolean;
}

export interface ShotCoverageCell {
  distanceBand: DistanceBand;
  finishLane: FinishLane;
  coveredBy: Array<{
    bagItemId: string;
    discName: string;
    throwType: ThrowType;
    distanceFt: number;
    finishXFt: number;
  }>;
}

export interface OverlapWarning {
  discA: EvaluatedBagDisc;
  discB: EvaluatedBagDisc;
  throwType: ThrowType;
  separationFt: number;
  message: string;
}

export interface PowerMismatchWarning {
  item: EvaluatedBagDisc;
  throwType: ThrowType;
  effectiveArmSpeed: number;
  speedDeficit: number;
  message: string;
}

export interface DiscRecommendation {
  disc: DiscSpec;
  targetSpeedTier: SpeedTier;
  targetStability: StabilityBucket;
  throwType: ThrowType;
  simulated: SimulatedFlight;
  reason: string;
  score: number;
}

export interface GapSummary {
  speedTier: SpeedTier;
  stability: StabilityBucket;
  priority: "high" | "medium" | "low";
  reason: string;
  recommendations: DiscRecommendation[];
}

export interface BagAnalysisResult {
  mode: AnalysisMode;
  profile: PlayerProfile;
  evaluatedDiscs: EvaluatedBagDisc[];
  matrix: MatrixCell[];
  shotCoverage: ShotCoverageCell[];
  overlaps: OverlapWarning[];
  powerMismatches: PowerMismatchWarning[];
  gaps: GapSummary[];
  balanceSummary: {
    understableCount: number;
    neutralCount: number;
    overstableCount: number;
    totalDiscs: number;
  };
}
