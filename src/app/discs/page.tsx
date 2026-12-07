import { Suspense } from "react";
import { connection } from "next/server";
import { DiscCatalogClient } from "@/components/DiscCatalogClient";
import { getAllDiscs, getDefaultBagItems } from "@/db/queries";

async function CatalogDataLoader() {
  await connection();
  const discs = getAllDiscs();
  const bagItems = getDefaultBagItems();

  return (
    <DiscCatalogClient
      discs={discs}
      initialBagDiscIds={bagItems.map((b) => b.disc.id)}
    />
  );
}

export default function DiscsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-8 text-center text-sm text-slate-400">
          Loading PDGA disc catalog...
        </div>
      }
    >
      <CatalogDataLoader />
    </Suspense>
  );
}
