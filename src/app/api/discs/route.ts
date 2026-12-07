import { connection, type NextRequest } from "next/server";
import { getAllDiscs } from "@/db/queries";

export async function GET(request: NextRequest) {
  await connection();
  const { searchParams } = request.nextUrl;
  const q = searchParams.get("q")?.trim().toLowerCase() ?? "";
  const category = searchParams.get("category")?.trim() ?? "";
  const manufacturer = searchParams.get("manufacturer")?.trim() ?? "";

  let items = getAllDiscs();

  if (q) {
    items = items.filter(
      (d) =>
        d.model.toLowerCase().includes(q) ||
        d.manufacturer.toLowerCase().includes(q) ||
        (d.pdgaCertNumber?.toLowerCase().includes(q) ?? false)
    );
  }
  if (category && category !== "all") {
    items = items.filter((d) => d.category === category);
  }
  if (manufacturer && manufacturer !== "all") {
    items = items.filter((d) => d.manufacturer === manufacturer);
  }

  return Response.json({ discs: items });
}
