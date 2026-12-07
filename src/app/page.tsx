import { Suspense } from "react";
import { connection } from "next/server";
import { SimulatorClient } from "@/components/SimulatorClient";
import {
  getAllDiscs,
  getDefaultBagItems,
  getDefaultProfile,
} from "@/db/queries";

async function SimulatorDataLoader() {
  await connection();
  const discs = getAllDiscs();
  const profile = getDefaultProfile();
  const bagItems = getDefaultBagItems();

  return (
    <SimulatorClient
      discs={discs}
      initialProfile={profile}
      initialBagDiscIds={bagItems.map((b) => b.disc.id)}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-8 text-center text-sm text-slate-400">
          Loading flight simulator...
        </div>
      }
    >
      <SimulatorDataLoader />
    </Suspense>
  );
}
