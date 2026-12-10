import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeEffectiveRatings,
  distanceFtToMph,
  estimateEffectiveArmSpeed,
  mphToPotentialDistanceFt,
  simulateFlight,
} from "./engine";
import type { DiscSpec } from "./types";

const LUNA: DiscSpec = {
  id: "discraft-luna",
  manufacturer: "Discraft",
  model: "Luna",
  category: "Putter",
  speed: 3,
  glide: 3,
  turn: 0,
  fade: 3,
};

const BUZZZ_SS: DiscSpec = {
  id: "discraft-buzzz-ss",
  manufacturer: "Discraft",
  model: "Buzzz SS",
  category: "Midrange",
  speed: 5,
  glide: 4,
  turn: -2,
  fade: 1,
};

const TEEBIRD: DiscSpec = {
  id: "innova-teebird",
  manufacturer: "Innova",
  model: "TeeBird",
  category: "Fairway Driver",
  speed: 7,
  glide: 5,
  turn: 0,
  fade: 2,
};

const ZEUS: DiscSpec = {
  id: "discraft-zeus",
  manufacturer: "Discraft",
  model: "Zeus",
  category: "Distance Driver",
  speed: 12,
  glide: 5,
  turn: -1,
  fade: 3,
};

const LEOPARD3: DiscSpec = {
  id: "innova-leopard3",
  manufacturer: "Innova",
  model: "Leopard3",
  category: "Fairway Driver",
  speed: 7,
  glide: 5,
  turn: -2,
  fade: 1,
};

describe("flight-sim engine", () => {
  it("maps throwing distance to realistic effective arm speed", () => {
    assert.equal(estimateEffectiveArmSpeed(238), 7);
    assert.equal(estimateEffectiveArmSpeed(340), 10);
    assert.equal(estimateEffectiveArmSpeed(408), 12);
  });

  it("mirrors lateral trajectory between RHBH and RHFH / LHBH", () => {
    const rhbh = simulateFlight(ZEUS, {
      handedness: "RH",
      throwType: "BH",
      maxDistanceFt: 420,
      fhSpinFactor: 0,
    });
    const lhbh = simulateFlight(ZEUS, {
      handedness: "LH",
      throwType: "BH",
      maxDistanceFt: 420,
      fhSpinFactor: 0,
    });
    const rhfh = simulateFlight(ZEUS, {
      handedness: "RH",
      throwType: "FH",
      maxDistanceFt: 420,
      fhSpinFactor: 0,
    });

    assert.equal(rhbh.effective.directionSign, 1);
    assert.equal(lhbh.effective.directionSign, -1);
    assert.equal(rhfh.effective.directionSign, -1);

    assert.equal(rhbh.landing.xFt, -lhbh.landing.xFt);
    assert.equal(rhbh.landing.xFt, -rhfh.landing.xFt);
    assert.equal(rhbh.landing.yFt, rhfh.landing.yFt);
  });

  it("produces an authentic S-curve for Buzzz SS (straight launch -> turn right -> hook back left)", () => {
    const flight = simulateFlight(BUZZZ_SS, {
      handedness: "RH",
      throwType: "BH",
      maxDistanceFt: 350,
    });

    // Leaves teepad nearly straight in the first ~15% of flight
    const earlyPt = flight.points[Math.floor(flight.points.length * 0.12)];
    assert.ok(
      Math.abs(earlyPt.xFt) < 4,
      `Expected straight initial launch, got x=${earlyPt.xFt}`
    );

    // Breaks right in mid-flight, then hooks back left before landing
    assert.ok(
      flight.physics.peakTurnFt > 8,
      `Expected meaningful mid-flight turn right, got ${flight.physics.peakTurnFt}`
    );
    assert.ok(
      flight.landing.xFt < flight.physics.peakTurnFt,
      `Expected late fade back left from peak ${flight.physics.peakTurnFt}, landed at ${flight.landing.xFt}`
    );
  });

  it("matches realistic distance progression across Luna, Buzzz SS, TeeBird, and Zeus at 360 ft driver power", () => {
    const luna = simulateFlight(LUNA, { handedness: "RH", throwType: "BH", maxDistanceFt: 360 });
    const buzzz = simulateFlight(BUZZZ_SS, { handedness: "RH", throwType: "BH", maxDistanceFt: 360 });
    const teebird = simulateFlight(TEEBIRD, { handedness: "RH", throwType: "BH", maxDistanceFt: 360 });
    const zeus = simulateFlight(ZEUS, { handedness: "RH", throwType: "BH", maxDistanceFt: 360 });

    assert.ok(luna.totalDistanceFt >= 230 && luna.totalDistanceFt <= 265);
    assert.ok(buzzz.totalDistanceFt >= 265 && buzzz.totalDistanceFt <= 300);
    assert.ok(teebird.totalDistanceFt >= 300 && teebird.totalDistanceFt <= 335);
    assert.ok(zeus.totalDistanceFt >= 340 && zeus.totalDistanceFt <= 375);
  });

  it("makes an underpowered Speed 12 driver behave more overstable and shorter than a matched Speed 7 fairway", () => {
    const zeusAt240 = simulateFlight(ZEUS, {
      handedness: "RH",
      throwType: "BH",
      maxDistanceFt: 240,
    });
    const leopardAt240 = simulateFlight(LEOPARD3, {
      handedness: "RH",
      throwType: "BH",
      maxDistanceFt: 240,
    });

    assert.equal(zeusAt240.effective.powerAssessment, "underpowered");
    assert.ok(zeusAt240.effective.effectiveFade > ZEUS.fade);
    assert.ok(zeusAt240.effective.effectiveTurn > ZEUS.turn);
    assert.ok(zeusAt240.totalDistanceFt < leopardAt240.totalDistanceFt);
  });

  it("reduces distance and increases fade when thrown nose-up", () => {
    const flat = simulateFlight(BUZZZ_SS, {
      handedness: "RH",
      throwType: "BH",
      maxDistanceFt: 310,
      noseAngleDeg: 0,
    });
    const noseUp = simulateFlight(BUZZZ_SS, {
      handedness: "RH",
      throwType: "BH",
      maxDistanceFt: 310,
      noseAngleDeg: 6,
    });

    assert.ok(noseUp.totalDistanceFt < flat.totalDistanceFt);
    assert.ok(noseUp.effective.effectiveFade > flat.effective.effectiveFade);
  });

  it("shifts stability understable as a disc wears from new to beat-in", () => {
    const fresh = computeEffectiveRatings(BUZZZ_SS, {
      handedness: "RH",
      throwType: "BH",
      maxDistanceFt: 300,
      hyzerAngleDeg: 0,
      noseAngleDeg: 0,
      wear: "new",
      fhSpinFactor: 0.4,
    });
    const beatIn = computeEffectiveRatings(BUZZZ_SS, {
      handedness: "RH",
      throwType: "BH",
      maxDistanceFt: 300,
      hyzerAngleDeg: 0,
      noseAngleDeg: 0,
      wear: "beat-in",
      fhSpinFactor: 0.4,
    });

    assert.ok(beatIn.effectiveTurn < fresh.effectiveTurn);
    assert.ok(beatIn.netStability < fresh.netStability);
  });

  it("supports TechDisc MPH mode where nose angle & launch angle modify realized distance", () => {
    const mph52Clean = simulateFlight(ZEUS, {
      handedness: "RH",
      throwType: "BH",
      powerInputMode: "mph",
      speedMph: 52,
      launchAngleDeg: 9,
      noseAngleDeg: -2,
    });
    const mph52NoseUp = simulateFlight(ZEUS, {
      handedness: "RH",
      throwType: "BH",
      powerInputMode: "mph",
      speedMph: 52,
      launchAngleDeg: 9,
      noseAngleDeg: 4,
    });
    const mph52LowCeiling = simulateFlight(ZEUS, {
      handedness: "RH",
      throwType: "BH",
      powerInputMode: "mph",
      speedMph: 52,
      launchAngleDeg: 2,
      noseAngleDeg: 0,
    });

    assert.equal(mph52Clean.effective.estimatedMph, 52);
    assert.ok(mph52NoseUp.totalDistanceFt < mph52Clean.totalDistanceFt);
    assert.ok(mph52LowCeiling.totalDistanceFt < mph52Clean.totalDistanceFt);
    assert.ok(
      Math.abs(distanceFtToMph(mphToPotentialDistanceFt(52)) - 52) < 0.05
    );
  });

  it("applies gyroscopic stability from spin RPM (higher RPM resists turn and adds carry)", () => {
    const lowSpin = simulateFlight(BUZZZ_SS, {
      handedness: "RH",
      throwType: "BH",
      powerInputMode: "mph",
      speedMph: 52,
      spinRpm: 700,
    });
    const highSpin = simulateFlight(BUZZZ_SS, {
      handedness: "RH",
      throwType: "BH",
      powerInputMode: "mph",
      speedMph: 52,
      spinRpm: 1200,
    });

    assert.ok(lowSpin.effective.effectiveTurn < highSpin.effective.effectiveTurn);
    assert.ok(highSpin.totalDistanceFt > lowSpin.totalDistanceFt);
  });

  it("applies wind effects to distance and lateral drift", () => {
    const noWind = simulateFlight(BUZZZ_SS, {
      handedness: "RH",
      throwType: "BH",
      maxDistanceFt: 300,
    });
    const headwind = simulateFlight(BUZZZ_SS, {
      handedness: "RH",
      throwType: "BH",
      maxDistanceFt: 300,
      windMph: 10,
      windAngleDeg: 0,
    });
    const tailwind = simulateFlight(BUZZZ_SS, {
      handedness: "RH",
      throwType: "BH",
      maxDistanceFt: 300,
      windMph: 10,
      windAngleDeg: 180,
    });
    const crosswindRight = simulateFlight(BUZZZ_SS, {
      handedness: "RH",
      throwType: "BH",
      maxDistanceFt: 300,
      windMph: 10,
      windAngleDeg: 90,
    });
    const crosswindLeft = simulateFlight(BUZZZ_SS, {
      handedness: "RH",
      throwType: "BH",
      maxDistanceFt: 300,
      windMph: 10,
      windAngleDeg: 270,
    });

    assert.ok(headwind.totalDistanceFt < noWind.totalDistanceFt);
    assert.ok(tailwind.totalDistanceFt > noWind.totalDistanceFt);
    assert.ok(crosswindRight.landing.xFt > noWind.landing.xFt);
    assert.ok(crosswindLeft.landing.xFt < noWind.landing.xFt);
    assert.equal(
      headwind.effective.effectiveArmSpeed,
      noWind.effective.effectiveArmSpeed
    );
    assert.ok(
      headwind.effective.effectiveAirSpeed > noWind.effective.effectiveAirSpeed
    );
    assert.ok(
      tailwind.effective.effectiveAirSpeed < noWind.effective.effectiveAirSpeed
    );
  });

  it("applies weight effects to acceleration and wind carry", () => {
    const lightCalm = simulateFlight(BUZZZ_SS, {
      handedness: "RH",
      throwType: "BH",
      maxDistanceFt: 300,
      weightGrams: 155,
    });
    const heavyCalm = simulateFlight(BUZZZ_SS, {
      handedness: "RH",
      throwType: "BH",
      maxDistanceFt: 300,
      weightGrams: 175,
    });
    const lightHeadwind = simulateFlight(BUZZZ_SS, {
      handedness: "RH",
      throwType: "BH",
      maxDistanceFt: 300,
      weightGrams: 155,
      windMph: 15,
      windAngleDeg: 0,
    });
    const heavyHeadwind = simulateFlight(BUZZZ_SS, {
      handedness: "RH",
      throwType: "BH",
      maxDistanceFt: 300,
      weightGrams: 175,
      windMph: 15,
      windAngleDeg: 0,
    });
    const lightCrosswind = simulateFlight(BUZZZ_SS, {
      handedness: "RH",
      throwType: "BH",
      maxDistanceFt: 300,
      weightGrams: 155,
      windMph: 15,
      windAngleDeg: 90,
    });
    const heavyCrosswind = simulateFlight(BUZZZ_SS, {
      handedness: "RH",
      throwType: "BH",
      maxDistanceFt: 300,
      weightGrams: 175,
      windMph: 15,
      windAngleDeg: 90,
    });

    assert.ok(lightCalm.effective.estimatedMph > heavyCalm.effective.estimatedMph);
    assert.ok(
      lightCalm.effective.effectiveAirSpeed > heavyCalm.effective.effectiveAirSpeed
    );
    assert.ok(lightCalm.totalDistanceFt > heavyCalm.totalDistanceFt);

    const lightLoss = lightCalm.totalDistanceFt - lightHeadwind.totalDistanceFt;
    const heavyLoss = heavyCalm.totalDistanceFt - heavyHeadwind.totalDistanceFt;
    assert.ok(lightLoss > heavyLoss);

    const lightDrift = Math.abs(
      lightCrosswind.landing.xFt - lightCalm.landing.xFt
    );
    const heavyDrift = Math.abs(
      heavyCrosswind.landing.xFt - heavyCalm.landing.xFt
    );
    assert.ok(lightDrift > heavyDrift);
  });

  it("applies weight effects to turn and fade for a given disc, with lighter discs turning more and fading less", () => {
    const lightDisc = simulateFlight(BUZZZ_SS, {
      handedness: "RH",
      throwType: "BH",
      maxDistanceFt: 300,
      weightGrams: 165,
    });
    const heavyDisc = simulateFlight(BUZZZ_SS, {
      handedness: "RH",
      throwType: "BH",
      maxDistanceFt: 300,
      weightGrams: 175,
    });

    assert.ok(lightDisc.effective.effectiveTurn < heavyDisc.effective.effectiveTurn);
    assert.ok(lightDisc.effective.effectiveFade < heavyDisc.effective.effectiveFade);
  });
});
