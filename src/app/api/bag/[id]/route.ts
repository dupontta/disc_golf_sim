import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db, ensureDatabaseReady } from "@/db";
import { getDefaultBagItems } from "@/db/queries";
import { bagItems } from "@/db/schema";
import type { DiscWear } from "@/lib/flight-sim/types";

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/bag/[id]">
) {
  ensureDatabaseReady();
  const { id } = await ctx.params;
  const body = (await request.json()) as Partial<{
    wear: DiscWear;
    weightGrams: number | null;
    plastic: string | null;
  }>;

  const updates: Record<string, unknown> = {};
  if (body.wear === "new" || body.wear === "seasoned" || body.wear === "beat-in") {
    updates.wear = body.wear;
  }
  if (body.weightGrams !== undefined) updates.weightGrams = body.weightGrams;
  if (body.plastic !== undefined) updates.plastic = body.plastic;

  if (Object.keys(updates).length > 0) {
    db.update(bagItems).set(updates).where(eq(bagItems.id, id)).run();
  }

  return Response.json({ items: getDefaultBagItems() });
}

export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<"/api/bag/[id]">
) {
  ensureDatabaseReady();
  const { id } = await ctx.params;
  db.delete(bagItems).where(eq(bagItems.id, id)).run();
  return Response.json({ items: getDefaultBagItems() });
}
