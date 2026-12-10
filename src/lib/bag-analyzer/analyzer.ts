import {
  estimateEffectiveArmSpeed,
  mphToPotentialDistanceFt,
  simulateFlight,
} from "../flight-sim/engine";
import type {
  DiscSpec,
  PlayerProfile,
  SimulatedFlight,
  ThrowType,
} from "../flight-sim/types";
import type {
  AnalysisMode,
  BagAnalysisResult,
  BagDiscInput,
  DiscRecommendation,
  DistanceBand,
  EvaluatedBagDisc,
  FinishLane,
  GapSummary,
  MatrixCell,
  OverlapWarning,
  PowerMismatchWarning,
  ShotCoverageCell,
  SpeedTier,
  StabilityBucket,
} from "./types";

export const SPEED_TIERS: { id: SpeedTier; label: string; min: number; max: number }[] = [
  { id: "distance", label: "Distance (11–14)", min: 11, max: 15 },
  { id: "control", label: "Control (9–10)", min: 9, max: 10.99 },
  { id: "fairway", label: "Fairway (6–8)", min: 6, max: 8.99 },
  { id: "midrange", label: "Midrange (4–5)", min: 4, max: 5.99 },
  { id: "putter", label: "Putter (1–3)", min: 1, max: 3.99 },
];

export const STABILITY_BUCKETS: { id: StabilityBucket; label: string }[] = [
  { id: "overstable", label: "Overstable" },
  { id: "neutral", label: "Neutral / Straight" },
  { id: "understable", label: "Understable" },
];

export const DISTANCE_BANDS: { id: DistanceBand; label: string; min: number; max: number }[] = [
  { id: "long", label: "300+ ft", min: 300, max: 999 },
  { id: "medium", label: "225–299 ft", min: 225, max: 299.99 },
  { id: "short", label: "< 225 ft", min: 0, max: 224.99 },
];

export const FINISH_LANES: { id: FinishLane; label: string }[] = [
  { id: "left", label: "Finish Left" },
  { id: "straight", label: "Straight" },
  { id: "right", label: "Finish Right" },
];

export function getSpeedTier(speed: number): SpeedTier {
  if (speed >= 11) return "distance";
  if (speed >= 9) return "control";
  if (speed >= 6) return "fairway";
  if (speed >= 4) return "midrange";
  return "putter";
}

export function classifyStability(netStability: number): StabilityBucket {
  if (netStability <= -1.25) return "understable";
  if (netStability >= 1.5) return "overstable";
  return "neutral";
}

function getDistanceBand(distanceFt: number): DistanceBand {
  if (distanceFt >= 300) return "long";
  if (distanceFt >= 225) return "medium";
  return "short";
}

function isCoreSlotForPower(tier: SpeedTier, maxPowerFt: number): boolean {
  const armSpeed = estimateEffectiveArmSpeed(maxPowerFt);
  if (tier === "putter" || tier === "midrange") return true;
  if (tier === "fairway") return armSpeed >= 5.5;
  if (tier === "control") return armSpeed >= 8.0;
  return armSpeed >= 10.2; // distance drivers only core once throwing ~355+ ft
}

/**
 * Evaluates a player's bag at their actual BH and FH arm power, identifying:
 *  - Power-adjusted Effective Stability Matrix (5 speed tiers x 3 stability buckets)
 *  - Course Shot-Shape Coverage (BH, FH, or Combined Left/Straight/Right coverage)
 *  - Spatial Overlaps (discs landing within ~24 ft of each other)
 *  - Power Mismatches (discs significantly faster than arm speed)
 *  - Power-appropriate Gap Recommendations from the catalog
 */
export function analyzeBag(
  bag: BagDiscInput[],
  catalog: DiscSpec[],
  profile: PlayerProfile,
  mode: AnalysisMode = "COMBINED"
): BagAnalysisResult {
  const bhRefFt =
    profile.powerInputMode === "mph"
      ? Math.round(mphToPotentialDistanceFt(profile.bhSpeedMph))
      : profile.bhMaxDistanceFt;
  const fhRefFt =
    profile.powerInputMode === "mph"
      ? Math.round(mphToPotentialDistanceFt(profile.fhSpeedMph))
      : profile.fhMaxDistanceFt;

  const evaluatedDiscs: EvaluatedBagDisc[] = bag.map((item) => {
    const bhFlight = simulateFlight(item.disc, {
      handedness: profile.handedness,
      throwType: "BH",
      powerInputMode: profile.powerInputMode,
      maxDistanceFt: profile.bhMaxDistanceFt,
      speedMph: profile.bhSpeedMph,
      launchAngleDeg: profile.defaultLaunchDeg,
      hyzerAngleDeg: profile.defaultHyzerDeg,
      noseAngleDeg: profile.defaultNoseDeg,
      wear: item.wear,
      fhSpinFactor: profile.fhSpinFactor,
      weightGrams: item.weightGrams,
    });

    const fhFlight = simulateFlight(item.disc, {
      handedness: profile.handedness,
      throwType: "FH",
      powerInputMode: profile.powerInputMode,
      maxDistanceFt: profile.fhMaxDistanceFt,
      speedMph: profile.fhSpeedMph,
      launchAngleDeg: profile.defaultLaunchDeg,
      hyzerAngleDeg: profile.defaultHyzerDeg,
      noseAngleDeg: profile.defaultNoseDeg,
      wear: item.wear,
      fhSpinFactor: profile.fhSpinFactor,
      weightGrams: item.weightGrams,
    });

    // In COMBINED mode, matrix stability reflects the higher-powered primary throw
    // (or BH unless user explicitly switches to FH mode).
    const primaryFlight = mode === "FH" ? fhFlight : bhFlight;

    return {
      bagItemId: item.bagItemId,
      disc: item.disc,
      wear: item.wear,
      speedTier: getSpeedTier(item.disc.speed),
      bhFlight,
      fhFlight,
      primaryFlight,
      effectiveBucket: classifyStability(primaryFlight.effective.netStability),
    };
  });

  const activePowerFt =
    mode === "FH"
      ? fhRefFt
      : mode === "BH"
      ? bhRefFt
      : Math.max(bhRefFt, fhRefFt);

  const activeThrowType: ThrowType = mode === "FH" ? "FH" : "BH";

  // 1. Build 5x3 Effective Stability Matrix
  const matrix: MatrixCell[] = [];
  for (const tier of SPEED_TIERS) {
    for (const stab of STABILITY_BUCKETS) {
      const discsInCell = evaluatedDiscs.filter(
        (d) => d.speedTier === tier.id && d.effectiveBucket === stab.id
      );
      matrix.push({
        speedTier: tier.id,
        stability: stab.id,
        discs: discsInCell,
        isCoreForPower: isCoreSlotForPower(tier.id, activePowerFt),
      });
    }
  }

  // 2. Build Course Shot-Shape Coverage Grid
  const shotCoverage: ShotCoverageCell[] = [];
  for (const band of DISTANCE_BANDS) {
    for (const lane of FINISH_LANES) {
      const coveredBy: ShotCoverageCell["coveredBy"] = [];

      for (const item of evaluatedDiscs) {
        const flightsToCheck: Array<{ type: ThrowType; flight: SimulatedFlight }> =
          mode === "BH"
            ? [{ type: "BH", flight: item.bhFlight }]
            : mode === "FH"
            ? [{ type: "FH", flight: item.fhFlight }]
            : [
                { type: "BH", flight: item.bhFlight },
                { type: "FH", flight: item.fhFlight },
              ];

        for (const entry of flightsToCheck) {
          const distBand = getDistanceBand(entry.flight.totalDistanceFt);
          if (
            distBand === band.id &&
            entry.flight.finishDirection === lane.id
          ) {
            coveredBy.push({
              bagItemId: item.bagItemId,
              discName: `${item.disc.manufacturer} ${item.disc.model}`,
              throwType: entry.type,
              distanceFt: Math.round(entry.flight.totalDistanceFt),
              finishXFt: Math.round(entry.flight.landing.xFt),
            });
          }
        }
      }

      shotCoverage.push({
        distanceBand: band.id,
        finishLane: lane.id,
        coveredBy,
      });
    }
  }

  // 3. Spatial Overlap Detection (landing within 24 ft of each other)
  const overlaps: OverlapWarning[] = [];
  for (let i = 0; i < evaluatedDiscs.length; i++) {
    for (let j = i + 1; j < evaluatedDiscs.length; j++) {
      const a = evaluatedDiscs[i];
      const b = evaluatedDiscs[j];
      const sep = Math.hypot(
        a.primaryFlight.landing.xFt - b.primaryFlight.landing.xFt,
        a.primaryFlight.landing.yFt - b.primaryFlight.landing.yFt
      );

      if (sep <= 24) {
        overlaps.push({
          discA: a,
          discB: b,
          throwType: activeThrowType,
          separationFt: Math.round(sep),
          message: `At ${Math.round(activePowerFt)} ft ${activeThrowType} power, ${a.disc.model} and ${b.disc.model} land within ${Math.round(sep)} ft of each other.`,
        });
      }
    }
  }

  // 4. Power Mismatch Warnings
  const powerMismatches: PowerMismatchWarning[] = [];
  for (const item of evaluatedDiscs) {
    const deficit = -item.primaryFlight.effective.speedDelta;
    if (deficit >= 2.5) {
      powerMismatches.push({
        item,
        throwType: activeThrowType,
        effectiveArmSpeed: item.primaryFlight.effective.effectiveArmSpeed,
        speedDeficit: Math.round(deficit * 10) / 10,
        message: `${item.disc.model} (Speed ${item.disc.speed}) exceeds your ~${item.primaryFlight.effective.effectiveArmSpeed} ${activeThrowType} arm speed (${activePowerFt} ft), so it will stall earlier and behave more overstable.`,
      });
    }
  }

  // 5. Gap Detection & Power-Aware Recommendations
  const baggedDiscIds = new Set(bag.map((b) => b.disc.id));
  const candidatePool = catalog.filter((d) => !baggedDiscIds.has(d.id));

  const emptyCoreCells = matrix.filter(
    (cell) => cell.discs.length === 0 && cell.isCoreForPower
  );

  // Prioritize lower-speed foundational slots before high-speed drivers
  const tierPriorityWeight: Record<SpeedTier, number> = {
    fairway: 5,
    midrange: 4,
    putter: 3,
    control: 2,
    distance: 1,
  };
  const stabilityPriorityWeight: Record<StabilityBucket, number> = {
    neutral: 3,
    understable: 2,
    overstable: 1,
  };

  emptyCoreCells.sort((a, b) => {
    const scoreA = tierPriorityWeight[a.speedTier] * 10 + stabilityPriorityWeight[a.stability];
    const scoreB = tierPriorityWeight[b.speedTier] * 10 + stabilityPriorityWeight[b.stability];
    return scoreB - scoreA;
  });

  const gaps: GapSummary[] = emptyCoreCells.slice(0, 5).map((cell) => {
    const recommendations = findRecommendationsForSlot(
      candidatePool,
      cell.speedTier,
      cell.stability,
      profile,
      activeThrowType,
      activePowerFt
    );

    const priority: GapSummary["priority"] =
      cell.speedTier === "fairway" || cell.speedTier === "midrange"
        ? "high"
        : cell.speedTier === "putter" || cell.speedTier === "control"
        ? "medium"
        : "low";

    return {
      speedTier: cell.speedTier,
      stability: cell.stability,
      priority,
      reason: buildGapReason(cell.speedTier, cell.stability, activeThrowType, activePowerFt),
      recommendations,
    };
  });

  const understableCount = evaluatedDiscs.filter(
    (d) => d.effectiveBucket === "understable"
  ).length;
  const neutralCount = evaluatedDiscs.filter(
    (d) => d.effectiveBucket === "neutral"
  ).length;
  const overstableCount = evaluatedDiscs.filter(
    (d) => d.effectiveBucket === "overstable"
  ).length;

  return {
    mode,
    profile,
    evaluatedDiscs,
    matrix,
    shotCoverage,
    overlaps,
    powerMismatches,
    gaps,
    balanceSummary: {
      understableCount,
      neutralCount,
      overstableCount,
      totalDiscs: evaluatedDiscs.length,
    },
  };
}

function buildGapReason(
  tier: SpeedTier,
  stability: StabilityBucket,
  throwType: ThrowType,
  powerFt: number
): string {
  const tierLabel = SPEED_TIERS.find((t) => t.id === tier)?.label ?? tier;
  return `No ${stability} ${tierLabel} option detected at your ${powerFt} ft ${throwType} power.`;
}

function findRecommendationsForSlot(
  candidates: DiscSpec[],
  targetTier: SpeedTier,
  targetStability: StabilityBucket,
  profile: PlayerProfile,
  throwType: ThrowType,
  powerFt: number
): DiscRecommendation[] {
  const targetStabilityValue =
    targetStability === "understable"
      ? -2.2
      : targetStability === "overstable"
      ? 2.5
      : 0.2;

  const armSpeed = estimateEffectiveArmSpeed(powerFt);

  const scored: DiscRecommendation[] = [];

  for (const disc of candidates) {
    if (getSpeedTier(disc.speed) !== targetTier) continue;

    const sim = simulateFlight(disc, {
      handedness: profile.handedness,
      throwType,
      powerInputMode: profile.powerInputMode,
      maxDistanceFt: powerFt,
      speedMph: throwType === "FH" ? profile.fhSpeedMph : profile.bhSpeedMph,
      launchAngleDeg: profile.defaultLaunchDeg,
      hyzerAngleDeg: profile.defaultHyzerDeg,
      noseAngleDeg: profile.defaultNoseDeg,
      wear: "new",
      fhSpinFactor: profile.fhSpinFactor,
    });

    const bucket = classifyStability(sim.effective.netStability);
    if (bucket !== targetStability) continue;

    // Score closeness to ideal stability target + penalize discs far above arm speed
    const stabilityError = Math.abs(sim.effective.netStability - targetStabilityValue);
    const speedOverreachPenalty = Math.max(0, disc.speed - armSpeed - 0.5) * 1.4;
    const score = Math.max(0, 100 - stabilityError * 18 - speedOverreachPenalty * 15);

    scored.push({
      disc,
      targetSpeedTier: targetTier,
      targetStability,
      throwType,
      simulated: sim,
      score: Math.round(score),
      reason: `Flies with effective ${sim.effective.effectiveTurn} / ${sim.effective.effectiveFade} (~${Math.round(sim.totalDistanceFt)} ft) at your ${powerFt} ft ${throwType} power.`,
    });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 3);
}
