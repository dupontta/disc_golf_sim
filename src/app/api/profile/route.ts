import { eq } from "drizzle-orm";
import { connection, type NextRequest } from "next/server";
import { db, ensureDatabaseReady } from "@/db";
import { getDefaultProfile } from "@/db/queries";
import { playerProfiles } from "@/db/schema";
import { clamp } from "@/lib/flight-sim/engine";

export async function GET() {
  await connection();
  return Response.json({ profile: getDefaultProfile() });
}

export async function PUT(request: NextRequest) {
  ensureDatabaseReady();
  const body = (await request.json()) as Partial<{
    handedness: string;
    powerInputMode: string;
    bhMaxDistanceFt: number;
    fhMaxDistanceFt: number;
    bhSpeedMph: number;
    fhSpeedMph: number;
    defaultLaunchDeg: number;
    defaultHyzerDeg: number;
    defaultNoseDeg: number;
    fhSpinFactor: number;
  }>;

  const current = getDefaultProfile();
  const updated = {
    handedness: body.handedness === "LH" ? "LH" : body.handedness === "RH" ? "RH" : current.handedness,
    powerInputMode: body.powerInputMode === "mph" ? "mph" : body.powerInputMode === "distance" ? "distance" : current.powerInputMode,
    bhMaxDistanceFt: Math.round(
      clamp(body.bhMaxDistanceFt ?? current.bhMaxDistanceFt, 120, 600)
    ),
    fhMaxDistanceFt: Math.round(
      clamp(body.fhMaxDistanceFt ?? current.fhMaxDistanceFt, 100, 550)
    ),
    bhSpeedMph: clamp(body.bhSpeedMph ?? current.bhSpeedMph, 25, 80),
    fhSpeedMph: clamp(body.fhSpeedMph ?? current.fhSpeedMph, 25, 80),
    defaultLaunchDeg: clamp(body.defaultLaunchDeg ?? current.defaultLaunchDeg, -5, 25),
    defaultHyzerDeg: clamp(body.defaultHyzerDeg ?? current.defaultHyzerDeg, -35, 40),
    defaultNoseDeg: clamp(body.defaultNoseDeg ?? current.defaultNoseDeg, -8, 12),
    fhSpinFactor: clamp(body.fhSpinFactor ?? current.fhSpinFactor, 0, 1),
    updatedAt: new Date(),
  };

  db.update(playerProfiles)
    .set(updated)
    .where(eq(playerProfiles.id, "default"))
    .run();

  return Response.json({ profile: getDefaultProfile() });
}
