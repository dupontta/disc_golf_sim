import crypto from "node:crypto";
import { connection, type NextRequest } from "next/server";
import { db, ensureDatabaseReady } from "@/db";
import { getDefaultBagItems } from "@/db/queries";
import { bagItems } from "@/db/schema";
import type { DiscWear } from "@/lib/flight-sim/types";

export async function GET() {
  await connection();
  return Response.json({ items: getDefaultBagItems() });
}

export async function POST(request: NextRequest) {
  ensureDatabaseReady();
  const body = (await request.json()) as {
    discId?: string;
    wear?: DiscWear;
    weightGrams?: number | null;
    plastic?: string | null;
  };

  if (!body.discId) {
    return Response.json({ error: "discId is required" }, { status: 400 });
  }

  const wear: DiscWear =
    body.wear === "seasoned" || body.wear === "beat-in" ? body.wear : "new";

  const id = crypto.randomUUID();
  db.insert(bagItems)
    .values({
      id,
      profileId: "default",
      discId: body.discId,
      wear,
      weightGrams: body.weightGrams ?? null,
      plastic: body.plastic ?? null,
      notes: null,
      createdAt: new Date(),
    })
    .run();

  return Response.json({ id, items: getDefaultBagItems() }, { status: 201 });
}
