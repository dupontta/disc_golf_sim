import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { analyzeBag } from "./analyzer";
import type { DiscSpec, PlayerProfile } from "../flight-sim/types";

const CATALOG: DiscSpec[] = [
  {
    id: "innova-aviar",
    manufacturer: "Innova",
    model: "Aviar",
    category: "Putter",
    speed: 2,
    glide: 3,
    turn: 0,
    fade: 1,
  },
  {
    id: "discraft-buzzz",
    manufacturer: "Discraft",
    model: "Buzzz",
    category: "Midrange",
    speed: 5,
    glide: 4,
    turn: -1,
    fade: 1,
  },
  {
    id: "innova-leopard3",
    manufacturer: "Innova",
    model: "Leopard3",
    category: "Fairway Driver",
    speed: 7,
    glide: 5,
    turn: -2,
    fade: 1,
  },
  {
    id: "innova-teebird",
    manufacturer: "Innova",
    model: "Teebird",
    category: "Fairway Driver",
    speed: 7,
    glide: 5,
    turn: 0,
    fade: 2,
  },
  {
    id: "innova-firebird",
    manufacturer: "Innova",
    model: "Firebird",
    category: "Control Driver",
    speed: 9,
    glide: 3,
    turn: 0,
    fade: 4,
  },
  {
    id: "innova-destroyer",
    manufacturer: "Innova",
    model: "Destroyer",
    category: "Distance Driver",
    speed: 12,
    glide: 5,
    turn: -1,
    fade: 3,
  },
];

const PROFILE: PlayerProfile = {
  handedness: "RH",
  powerInputMode: "distance",
  bhMaxDistanceFt: 260,
  fhMaxDistanceFt: 230,
  bhSpeedMph: 40,
  fhSpeedMph: 37,
  defaultLaunchDeg: 9,
  defaultHyzerDeg: 0,
  defaultNoseDeg: 0,
  fhSpinFactor: 0.4,
};

describe("bag-analyzer", () => {
  it("flags power mismatches for high-speed drivers at 260 ft BH power", () => {
    const result = analyzeBag(
      [
        { bagItemId: "1", disc: CATALOG[5], wear: "new" }, // Destroyer (12 speed)
      ],
      CATALOG,
      PROFILE,
      "BH"
    );

    assert.equal(result.powerMismatches.length, 1);
    assert.equal(result.powerMismatches[0].item.disc.id, "innova-destroyer");
  });

  it("accounts for separate FH power in COMBINED shot coverage", () => {
    const result = analyzeBag(
      [
        { bagItemId: "1", disc: CATALOG[4], wear: "new" }, // Firebird (overstable)
      ],
      CATALOG,
      PROFILE,
      "COMBINED"
    );

    const rightFinishShortOrMedium = result.shotCoverage.filter(
      (cell) =>
        cell.finishLane === "right" &&
        (cell.distanceBand === "short" || cell.distanceBand === "medium") &&
        cell.coveredBy.some((entry) => entry.throwType === "FH")
    );

    assert.ok(
      rightFinishShortOrMedium.length > 0,
      "Expected RHFH Firebird to cover right-finishing lane"
    );
  });

  it("recommends power-appropriate discs for missing core slots", () => {
    const result = analyzeBag(
      [{ bagItemId: "1", disc: CATALOG[0], wear: "new" }], // Only Aviar
      CATALOG,
      PROFILE,
      "BH"
    );

    const recommendedIds = result.gaps.flatMap((g) =>
      g.recommendations.map((r) => r.disc.id)
    );

    assert.ok(
      recommendedIds.includes("innova-leopard3") ||
        recommendedIds.includes("discraft-buzzz"),
      "Expected power-appropriate fairway or midrange recommendation"
    );
  });
});
