import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parsePdgaCsv } from "./csv-parser";
import { estimateFlightFromSpecs } from "./flight-estimator";

describe("pdga-sync csv parser & estimator", () => {
  it("parses PDGA CSV rows with quoted fields", () => {
    const sample = `Manufacturer / Distributor,Disc Model,Max Weight (gr),Diameter (cm),Height (cm),Rim Depth (cm),Inside Rim Diameter (cm),Rim Thickness (cm),Rim Configuration,Certification Number,Approved Date
"Innova Champion Discs, Inc.",Destroyer,175.1,21.1,1.6,1.2,16.7,2.2,27.5,07-17,2007-08-06
Discraft,Luna,175.1,21.1,2.1,1.5,18.9,1.1,49.0,19-20,2019-02-01`;

    const records = parsePdgaCsv(sample);
    assert.equal(records.length, 2);
    assert.equal(records[0].manufacturer, "Innova Champion Discs, Inc.");
    assert.equal(records[0].rimThicknessCm, 2.2);
    assert.equal(records[1].model, "Luna");
    assert.equal(records[1].pdgaCertNumber, "19-20");
  });

  it("estimates higher speed for wider rims and lower speed for putter rims", () => {
    const driverEst = estimateFlightFromSpecs({
      manufacturer: "Test",
      model: "Driver",
      maxWeightGrams: 175,
      diameterCm: 21.1,
      heightCm: 1.6,
      rimDepthCm: 1.2,
      insideRimDiameterCm: 16.7,
      rimThicknessCm: 2.2,
      rimConfiguration: 27.5,
      pdgaCertNumber: "99-1",
      approvalDate: "2020-01-01",
    });
    const putterEst = estimateFlightFromSpecs({
      manufacturer: "Test",
      model: "Putter",
      maxWeightGrams: 175,
      diameterCm: 21.2,
      heightCm: 2.0,
      rimDepthCm: 1.5,
      insideRimDiameterCm: 19.0,
      rimThicknessCm: 1.1,
      rimConfiguration: 49.0,
      pdgaCertNumber: "99-2",
      approvalDate: "2020-01-01",
    });

    assert.ok(driverEst.speed >= 11);
    assert.ok(putterEst.speed <= 4);
  });
});
