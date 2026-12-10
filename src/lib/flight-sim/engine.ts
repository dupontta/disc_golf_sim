import type {
  DiscSpec,
  DiscWear,
  EffectiveRatings,
  FlightPoint,
  Handedness,
  NormalizedThrowInput,
  PhysicsSummary,
  SimulatedFlight,
  ThrowInput,
  ThrowType,
} from "./types";

const WEAR_OFFSETS: Record<DiscWear, { turn: number; fade: number }> = {
  new: { turn: 0, fade: 0 },
  seasoned: { turn: -0.6, fade: -0.35 },
  "beat-in": { turn: -1.35, fade: -0.7 },
};

/**
 * Empirical Spin-to-Speed ratios measured across 12,387 TechDisc throws
 * (Champions Cup 2025, PDGA Worlds 2024 & 2026):
 *   - Backhand (n=8,887): avg 18.54 RPM per MPH
 *   - Forehand (n=3,452): avg 14.18 RPM per MPH (~23.5% lower spin per MPH)
 */
export const EMPIRICAL_BH_RPM_PER_MPH = 18.54;
export const EMPIRICAL_FH_RPM_PER_MPH = 14.18;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Converts TechDisc launch speed (MPH) to clean potential driver distance (ft).
 */
export function mphToPotentialDistanceFt(speedMph: number): number {
  const mph = clamp(speedMph, 25, 80);
  return round2(clamp((mph - 12) * 9.4, 110, 620));
}

/**
 * Inverse benchmark: estimates clean TechDisc launch speed (MPH) from max distance (ft).
 */
export function distanceFtToMph(distanceFt: number): number {
  const dist = clamp(distanceFt, 110, 620);
  return round2(clamp(dist / 9.4 + 12, 25, 80));
}

/**
 * Estimates typical spin RPM from launch speed & throw type using empirical
 * TechDisc BH/FH ratios (adjusted by fhSpinFactor for forehands when explicit RPM isn't given).
 */
export function estimateSpinRpm(
  speedMph: number,
  throwType: ThrowType,
  fhSpinFactor = 0.4
): number {
  if (throwType === "BH") {
    return Math.round(speedMph * EMPIRICAL_BH_RPM_PER_MPH);
  }
  const f = clamp(fhSpinFactor, 0, 1);
  // 0.0 -> matches BH spin (18.54), 0.4 -> empirical FH avg (14.18), 1.0 -> low-spin FH (10.5)
  const ratio =
    f <= 0.4
      ? EMPIRICAL_BH_RPM_PER_MPH - (f / 0.4) * (EMPIRICAL_BH_RPM_PER_MPH - EMPIRICAL_FH_RPM_PER_MPH)
      : EMPIRICAL_FH_RPM_PER_MPH - ((f - 0.4) / 0.6) * (EMPIRICAL_FH_RPM_PER_MPH - 10.5);
  return Math.round(speedMph * ratio);
}

/**
 * Converts a player's max driver distance (in feet) into an approximate
 * "effective disc speed" rating (~34 ft per Speed rating).
 */
export function estimateEffectiveArmSpeed(maxDistanceFt: number): number {
  const clampedDist = clamp(maxDistanceFt, 120, 600);
  return round2(clamp(clampedDist / 34, 3.0, 15.5));
}

/**
 * Determines horizontal spin orientation (+1 vs -1) for turn & fade.
 *
 * Standard flight numbers assume RHBH (clockwise spin viewed from above):
 *   Turn drifts RIGHT (+x), Fade hooks LEFT (-x).
 * LHFH also spins clockwise -> +1 orientation.
 * LHBH & RHFH spin counter-clockwise -> -1 orientation (Turn LEFT, Fade RIGHT).
 */
export function getSpinDirectionSign(
  handedness: Handedness,
  throwType: ThrowType
): 1 | -1 {
  const isClockwise =
    (handedness === "RH" && throwType === "BH") ||
    (handedness === "LH" && throwType === "FH");
  return isClockwise ? 1 : -1;
}

/**
 * Calculates headwind & crosswind components from wind speed & direction
 * (0° = headwind, 90° = blowing L->R, 180° = tailwind, 270° = blowing R->L)
 */
function getWindComponents(windMph: number, windAngleDeg: number) {
  const windRad = (windAngleDeg * Math.PI) / 180;
  return {
    headwindMph: windMph * Math.cos(windRad),   // + headwind, - tailwind
    crosswindMph: windMph * Math.sin(windRad),  // + blowing L->R, - blowing R->L
  };
}

/**
 * Computes the wind mass multiplier based on disc weight (lighter discs are more affected by wind).
 */
function getWindMassMultiplier(weightGrams: number): number {
  return clamp(175 / weightGrams, 0.9, 1.35);
}

export function normalizeThrowInput(rawInput: ThrowInput, disc: DiscSpec): Required<NormalizedThrowInput> {
  const mode = rawInput.powerInputMode ?? "distance";
  const resolvedDistFt = clamp(rawInput.maxDistanceFt ?? 300, 100, 620);
  const resolvedMph = clamp(
    rawInput.speedMph ?? distanceFtToMph(resolvedDistFt),
    25,
    80
  );
  const fhSpinFactor = clamp(rawInput.fhSpinFactor ?? 0.4, 0, 1);
  const referenceMphForSpin =
    mode === "mph" ? resolvedMph : distanceFtToMph(resolvedDistFt);
  const resolvedSpinRpm = clamp(
    rawInput.spinRpm ??
      estimateSpinRpm(referenceMphForSpin, rawInput.throwType, fhSpinFactor),
    350,
    1800
  );

  return {
    handedness: rawInput.handedness,
    throwType: rawInput.throwType,
    powerInputMode: mode,
    maxDistanceFt: resolvedDistFt,
    speedMph: resolvedMph,
    spinRpm: resolvedSpinRpm,
    launchAngleDeg: clamp(rawInput.launchAngleDeg ?? 9, -5, 25),
    hyzerAngleDeg: clamp(rawInput.hyzerAngleDeg ?? 0, -35, 40),
    noseAngleDeg: clamp(rawInput.noseAngleDeg ?? 0, -8, 12),
    wear: rawInput.wear ?? "new",
    fhSpinFactor,
    windMph: clamp(rawInput.windMph ?? 0, 0, 25),
    windAngleDeg: clamp(rawInput.windAngleDeg ?? 0, 0, 360),
    weightGrams: clamp(
      rawInput.weightGrams ?? disc.maxWeightGrams ?? 175,
      130,
      200
    ),
  };
}

/**
 * Adjusts a disc's printed flight ratings (Speed, Glide, Turn, Fade) for:
 *  - Player arm speed (from Distance ft or TechDisc MPH) vs. disc speed requirement
 *  - Spin-to-speed gyroscopic stability (RPM/MPH relative to BH baseline 18.54)
 *  - Disc wear (new / seasoned / beat-in)
 *  - Nose angle & launch angle aerodynamic effects
 *  - Wind effects (headwind/tailwind)
 *  - Disc weight (optional override)
 */
export function computeEffectiveRatings(
  disc: DiscSpec,
  rawInput: ThrowInput
): EffectiveRatings {
  const input = normalizeThrowInput(rawInput, disc);
  const { headwindMph } = getWindComponents(input.windMph, input.windAngleDeg);

  const estimatedMph =
    input.powerInputMode === "mph"
      ? round2(input.speedMph)
      : distanceFtToMph(input.maxDistanceFt);

  const refWeight = disc.maxWeightGrams ?? 175;
  const weightDelta = refWeight - input.weightGrams;
  // Lighter discs accelerate ~0.07 mph faster per gram lighter
  const weightAdjustedMph = estimatedMph + weightDelta * 0.07;
  const windMassMultiplier = getWindMassMultiplier(input.weightGrams);
  const apparentMph = clamp(
    weightAdjustedMph + headwindMph * windMassMultiplier,
    20,
    95
  );

  const referenceDistFt =
    input.powerInputMode === "mph"
      ? mphToPotentialDistanceFt(input.speedMph)
      : input.maxDistanceFt;

  const effectiveArmSpeed = estimateEffectiveArmSpeed(referenceDistFt);
  const apparentDistFt = mphToPotentialDistanceFt(apparentMph);
  const effectiveAirSpeed = estimateEffectiveArmSpeed(apparentDistFt);
  const speedDelta = round2(effectiveAirSpeed - disc.speed);

  let turnPowerShift = 0;
  let fadePowerShift = 0;

  if (speedDelta < 0) {
    const deficit = Math.abs(speedDelta);
    turnPowerShift = Math.min(2.0, deficit * 0.28);
    fadePowerShift = Math.min(2.0, deficit * 0.22);
  } else {
    turnPowerShift = -Math.tanh(speedDelta / 4.5) * 0.72;
    fadePowerShift = -Math.tanh(speedDelta / 5.5) * 0.32;
  }

  // Gyroscopic stability from actual spin-to-speed ratio:
  // Baseline BH is 18.54 rpm/mph. Lower spin (e.g. FH ~14.18) reduces gyroscopic
  // resistance, allowing more turn; high spin (>20 rpm/mph) keeps the disc straighter.
  const rpmPerMph = round2(input.spinRpm / Math.max(20, apparentMph));
  const spinRatioDelta = (rpmPerMph - EMPIRICAL_BH_RPM_PER_MPH) / EMPIRICAL_BH_RPM_PER_MPH;
  const gyroTurnShift = clamp(spinRatioDelta * 1.45, -0.95, 0.65);

  const wearOffset = WEAR_OFFSETS[input.wear];

  const noseTurnShift = input.noseAngleDeg * 0.14;
  const noseFadeShift = input.noseAngleDeg * 0.14;

  const excessHighLaunch = Math.max(0, input.launchAngleDeg - 12);
  const launchFadeShift = excessHighLaunch * 0.05;

  const weightTurnShift = -weightDelta * 0.022; // 150g acts ~0.55 more understable

  const effectiveTurn = round2(
    clamp(
      disc.turn +
        turnPowerShift +
        wearOffset.turn +
        gyroTurnShift +
        noseTurnShift +
        weightTurnShift,
      -5.5,
      2.5
    )
  );

  const effectiveFade = round2(
    clamp(
      disc.fade +
        fadePowerShift +
        wearOffset.fade +
        noseFadeShift +
        launchFadeShift,
      0.15,
      6.0
    )
  );

  const netStability = round2(effectiveTurn + effectiveFade);
  const directionSign = getSpinDirectionSign(input.handedness, input.throwType);

  let powerAssessment: EffectiveRatings["powerAssessment"] = "matched";
  if (speedDelta <= -2.0) powerAssessment = "underpowered";
  else if (speedDelta >= 2.0) powerAssessment = "overpowered";

  return {
    effectiveArmSpeed,
    effectiveAirSpeed,
    estimatedMph: weightAdjustedMph,
    spinRpm: Math.round(input.spinRpm),
    rpmPerMph,
    speedDelta,
    effectiveTurn,
    effectiveFade,
    netStability,
    directionSign,
    powerAssessment,
    weightDelta
  };
}

/**
 * Computes realistic path length (feet) calibrated against 12,387 TechDisc throws:
 *  - Nose angle peaks around -1.5° (slight drop when overly nose-down, steep drag drop above +2°)
 *  - Launch angle peaks around 8°–10° (worm-burners < 4° hit ground sharply earlier)
 *  - Higher spin RPM adds modest carry stability (~+3–5%)
 */
function computePathLengthFt(
  disc: DiscSpec,
  input: Required<ThrowInput>,
  effective: EffectiveRatings,
  windComponents = getWindComponents(input.windMph, input.windAngleDeg)
): { pathLengthFt: number; groundCutRatio: number } {
  const baseDriverPotentialFt =
    input.powerInputMode === "mph"
      ? mphToPotentialDistanceFt(input.speedMph)
      : input.maxDistanceFt;

  const s = clamp(disc.speed, 1, 15);
  const speedCeilingRatio = clamp(
    0.56 + 0.048 * s - 0.00095 * s * s,
    0.6,
    1.03
  );

  let underpowerPenalty = 1.0;
  if (effective.speedDelta < -1.5) {
    const excessDeficit = Math.abs(effective.speedDelta) - 1.5;
    underpowerPenalty = clamp(1.0 - excessDeficit * 0.068, 0.58, 1.0);
  }

  let overpowerBonus = 1.0;
  if (effective.speedDelta > 1.5) {
    overpowerBonus = clamp(
      1.0 + Math.tanh((effective.speedDelta - 1.5) / 5) * 0.06,
      1.0,
      1.06
    );
  }

  // Empirical Launch Angle curve (from 12,387 TechDisc throws):
  // Peak at 7.5–10.5°. Drops gently from 7.5->4°, then sharply below 4° (worm-burner).
  let launchDistanceFactor = 1.0;
  let groundCutRatio = 1.0;
  if (input.launchAngleDeg < 7.5) {
    if (input.launchAngleDeg >= 4.0) {
      const deficit = 7.5 - input.launchAngleDeg;
      launchDistanceFactor = 1.0 - deficit * 0.025;
      groundCutRatio = 1.0 - deficit * 0.02;
    } else {
      const baseAt4 = 1.0 - 3.5 * 0.025; // 0.9125
      const extraLow = 4.0 - input.launchAngleDeg;
      launchDistanceFactor = clamp(baseAt4 - extraLow * 0.062, 0.45, 0.92);
      groundCutRatio = clamp(0.93 - extraLow * 0.055, 0.52, 0.93);
    }
  } else if (input.launchAngleDeg > 10.5) {
    const excess = input.launchAngleDeg - 10.5;
    if (excess <= 3.0) {
      launchDistanceFactor = 1.0 - excess * 0.015;
    } else {
      launchDistanceFactor = clamp(
        0.955 - (excess - 3.0) * 0.032,
        0.65,
        0.96
      );
    }
  }

  // Empirical Nose Angle curve (from 12,387 TechDisc throws):
  // Optimal carry peaks near -1.5°. Overly nose-down loses slight lift;
  // nose-up loses ~2.2%/deg up to +4° and ~3.4%/deg above +4°.
  let noseFactor = 1.0;
  if (input.noseAngleDeg < -1.5) {
    const tooDown = -1.5 - input.noseAngleDeg;
    noseFactor = clamp(1.0 - tooDown * 0.006, 0.94, 1.0);
  } else if (input.noseAngleDeg > -1.5) {
    const upFromOpt = input.noseAngleDeg + 1.5;
    if (upFromOpt <= 5.5) {
      noseFactor = 1.0 - upFromOpt * 0.021;
    } else {
      noseFactor = clamp(0.884 - (upFromOpt - 5.5) * 0.034, 0.62, 0.89);
    }
  }

  // Spin carry bonus/penalty relative to BH baseline (~18.54 rpm/mph)
  const spinFactor = clamp(
    1.0 + ((effective.rpmPerMph - EMPIRICAL_BH_RPM_PER_MPH) / EMPIRICAL_BH_RPM_PER_MPH) * 0.12,
    0.93,
    1.06
  );

  const glideFactor = 1 + (disc.glide - 4) * 0.022;
  const hyzerPenalty = clamp(
    1 - Math.abs(input.hyzerAngleDeg) * 0.002,
    0.9,
    1.0
  );

  // ground carry factor
  const windMassMultiplier = getWindMassMultiplier(input.weightGrams ?? disc.maxWeightGrams ?? 175);
  const windCarryFactor = clamp(
    1 - windComponents.headwindMph * windMassMultiplier * 0.011,
    0.68,
    1.25
  );

  // lighter discs accelerate faster, but lose more distance in wind; heavier discs accelerate slower, but carry better in wind
  const weightCarryFactor = clamp(1 + effective.weightDelta * 0.0014, 0.96, 1.04)

  const rawDist =
    baseDriverPotentialFt *
    speedCeilingRatio *
    underpowerPenalty *
    overpowerBonus *
    launchDistanceFactor *
    noseFactor *
    spinFactor *
    glideFactor *
    hyzerPenalty *
    windCarryFactor *
    weightCarryFactor;

  return {
    pathLengthFt: round2(clamp(rawDist, 55, 640)),
    groundCutRatio,
  };
}

/**
 * Runs a 60-step 2D aerodynamic phase simulation for a disc & throw input.
 */
export function simulateFlight(
  disc: DiscSpec,
  rawInput: ThrowInput
): SimulatedFlight {
  const input = normalizeThrowInput(rawInput, disc);
  const windComponents = getWindComponents(input.windMph, input.windAngleDeg);
  const effective = computeEffectiveRatings(disc, input);
  const { pathLengthFt, groundCutRatio } = computePathLengthFt(
    disc,
    input,
    effective,
    windComponents
  );
  const dir = effective.directionSign;

  let dragDecayK = round2(
    clamp(
      0.72 +
        (12 - disc.speed) * 0.032 +
        Math.max(0, input.noseAngleDeg) * 0.04 +
        Math.max(0, input.launchAngleDeg - 12) * 0.02,
      0.65,
      1.45
    )
  );

  const weightDragDelta = effective.weightDelta * 0.003;
  dragDecayK += weightDragDelta;

  const STEPS = 60;
  const activeSteps = Math.max(18, Math.round(STEPS * groundCutRatio));
  const dt = 1 / STEPS;

  let velocitySum = 0;
  for (let i = 0; i < activeSteps; i++) {
    const tMid = (i + 0.5) * dt;
    velocitySum += Math.exp(-dragDecayK * tMid);
  }
  const distanceScale = pathLengthFt / (velocitySum * dt);

  let xCanon = 0;
  let y = 0;
  let rollDeg = input.hyzerAngleDeg;
  let headingRad = -(input.hyzerAngleDeg * 0.16 * Math.PI) / 180;

  const points: FlightPoint[] = [
    {
      xFt: 0,
      yFt: 0,
      t: 0,
      rollDeg: round2(rollDeg),
      speedRatio: 1,
    },
  ];

  let maxTurnOffsetFt = 0;
  let peakTurnAtDownrangeFt = 0;
  let maxFadeOffsetFt = 0;
  let maxRollTurnDeg = Math.min(0, rollDeg);
  let xWindFt = 0;
  
  const windMassMultiplier = getWindMassMultiplier(input.weightGrams);
  const turnGain = 38;
  const fadeGain = 158;

  for (let i = 0; i < activeSteps; i++) {
    const tMid = (i + 0.5) * dt;
    const v = Math.exp(-dragDecayK * tMid);
    const vEnd = Math.exp(-dragDecayK);

    const speedProgress = clamp((v - vEnd) / Math.max(0.05, 1 - vEnd), 0, 1);

    const highSpeedFactor = Math.pow(
      clamp((speedProgress - 0.44) / 0.56, 0, 1),
      1.2
    );
    const lowSpeedFactor = Math.pow(
      clamp((0.76 - speedProgress) / 0.76, 0, 1),
      1.1
    );

    const turnTorque = effective.effectiveTurn * highSpeedFactor * turnGain;
    const fadeTorque =
      (effective.effectiveFade * fadeGain + Math.max(0, -rollDeg) * 2.2) *
      lowSpeedFactor;

    rollDeg = clamp(rollDeg + (turnTorque + fadeTorque) * dt, -34, 48);
    if (rollDeg < maxRollTurnDeg) maxRollTurnDeg = rollDeg;

    const turnRateRadPerT =
      -Math.sin((rollDeg * Math.PI) / 180) * (1.65 + 0.35 * v);
    headingRad = clamp(
      headingRad * (1 - 1.55 * dt) + turnRateRadPerT * dt,
      -Math.PI * 0.4,
      Math.PI * 0.4
    );

    const stepDist = v * distanceScale * dt;
    xCanon += Math.sin(headingRad) * stepDist;
    y += Math.cos(headingRad) * stepDist;

    const tEnd = (i + 1) / activeSteps;
    
    // Wind effect: crosswind component (positive = blowing L->R, negative = blowing R->L)
    xWindFt += windComponents.crosswindMph * windMassMultiplier * 1.35 * dt;
    const xWorld = round2(xCanon * dir + xWindFt);

    const yWorld = round2(y);

    points.push({
      xFt: xWorld,
      yFt: yWorld,
      t: round2(tEnd),
      rollDeg: round2(rollDeg),
      speedRatio: round2(v),
    });

    if (xCanon > maxTurnOffsetFt) {
      maxTurnOffsetFt = xCanon;
      peakTurnAtDownrangeFt = yWorld;
    }
    if (-xCanon > maxFadeOffsetFt) {
      maxFadeOffsetFt = -xCanon;
    }
  }

  const last = points[points.length - 1];
  const landing = { xFt: last.xFt, yFt: last.yFt };
  const totalDistanceFt = round2(Math.hypot(landing.xFt, landing.yFt));

  let finishDirection: SimulatedFlight["finishDirection"] = "straight";
  if (landing.xFt <= -12) finishDirection = "left";
  else if (landing.xFt >= 12) finishDirection = "right";

  const physics: PhysicsSummary = {
    dragDecayK,
    peakTurnFt: round2(maxTurnOffsetFt),
    peakTurnAtDownrangeFt: round2(peakTurnAtDownrangeFt),
    maxRollTurnDeg: round2(maxRollTurnDeg),
    finalRollFadeDeg: round2(rollDeg),
    launchAngleDeg: input.launchAngleDeg,
  };

  return {
    discId: disc.id,
    input,
    effective,
    physics,
    points,
    landing,
    totalDistanceFt,
    maxTurnOffsetFt: round2(maxTurnOffsetFt),
    maxFadeOffsetFt: round2(maxFadeOffsetFt),
    finishDirection,
  };
}
