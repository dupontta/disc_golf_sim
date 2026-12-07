import { Suspense } from "react";
import { connection } from "next/server";
import { BagAnalyzerClient } from "@/components/BagAnalyzerClient";
import {
  getAllDiscs,
  getDefaultBagItems,
  getDefaultProfile,
} from "@/db/queries";

async function BagDataLoader() {
  await connection();
  const catalog = getAllDiscs();
  const bag = getDefaultBagItems();
  const profile = getDefaultProfile();

  return (
    <BagAnalyzerClient
      catalog={catalog}
      initialBag={bag}
      initialProfile={profile}
    />
  );
}

export default function BagPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-8 text-center text-sm text-slate-400">
          Loading bag analyzer...
        </div>
      }
    >
      <BagDataLoader />
    </Suspense>
  );
}
