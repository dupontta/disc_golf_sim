"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Eye,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { FlightChart2D, type FlightLayer } from "./FlightChart2D";
import {
  DISTANCE_BANDS,
  FINISH_LANES,
  SPEED_TIERS,
  STABILITY_BUCKETS,
  analyzeBag,
} from "@/lib/bag-analyzer/analyzer";
import type {
  AnalysisMode,
  BagDiscInput,
  DiscRecommendation,
} from "@/lib/bag-analyzer/types";
import {
  distanceFtToMph,
  mphToPotentialDistanceFt,
} from "@/lib/flight-sim/engine";
import type {
  DiscWear,
  Handedness,
  PlayerProfile,
  PowerInputMode,
} from "@/lib/flight-sim/types";
import type { CatalogDisc } from "@/db/queries";

interface BagAnalyzerClientProps {
  catalog: CatalogDisc[];
  initialBag: BagDiscInput[];
  initialProfile: PlayerProfile;
}

const BAG_PALETTE = [
  "#10b981",
  "#38bdf8",
  "#f472b6",
  "#a78bfa",
  "#34d399",
  "#60a5fa",
  "#fb7185",
  "#2dd4bf",
];

export function BagAnalyzerClient({
  catalog,
  initialBag,
  initialProfile,
}: BagAnalyzerClientProps) {
  const [bag, setBag] = useState<BagDiscInput[]>(initialBag);
  const [mode, setMode] = useState<AnalysisMode>("COMBINED");
  const [handedness, setHandedness] = useState<Handedness>(
    initialProfile.handedness
  );
  const [powerInputMode, setPowerInputMode] = useState<PowerInputMode>(
    initialProfile.powerInputMode
  );
  const [bhPowerFt, setBhPowerFt] = useState(initialProfile.bhMaxDistanceFt);
  const [fhPowerFt, setFhPowerFt] = useState(initialProfile.fhMaxDistanceFt);
  const [bhSpeedMph, setBhSpeedMph] = useState(initialProfile.bhSpeedMph);
  const [fhSpeedMph, setFhSpeedMph] = useState(initialProfile.fhSpeedMph);
  const [addDiscId, setAddDiscId] = useState(catalog[0]?.id ?? "");
  const [previewRec, setPreviewRec] = useState<DiscRecommendation | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);

  const profile: PlayerProfile = useMemo(
    () => ({
      ...initialProfile,
      handedness,
      powerInputMode,
      bhMaxDistanceFt: bhPowerFt,
      fhMaxDistanceFt: fhPowerFt,
      bhSpeedMph,
      fhSpeedMph,
    }),
    [
      initialProfile,
      handedness,
      powerInputMode,
      bhPowerFt,
      fhPowerFt,
      bhSpeedMph,
      fhSpeedMph,
    ]
  );

  const analysis = useMemo(
    () => analyzeBag(bag, catalog, profile, mode),
    [bag, catalog, profile, mode]
  );

  const overlayLayers: FlightLayer[] = useMemo(() => {
    const layers: FlightLayer[] = analysis.evaluatedDiscs.map((item, idx) => ({
      id: item.bagItemId,
      label: `${item.disc.model} (${item.primaryFlight.input.throwType})`,
      color: item.disc.accentColor || BAG_PALETTE[idx % BAG_PALETTE.length],
      flight: item.primaryFlight,
    }));

    if (previewRec) {
      layers.push({
        id: `preview-${previewRec.disc.id}`,
        label: `Preview: ${previewRec.disc.model}`,
        color: "#facc15",
        dashed: true,
        flight: previewRec.simulated,
      });
    }

    return layers;
  }, [analysis.evaluatedDiscs, previewRec]);

  const handleModeSwitch = (nextMode: PowerInputMode) => {
    if (nextMode === powerInputMode) return;
    if (nextMode === "mph") {
      setBhSpeedMph(Math.round(distanceFtToMph(bhPowerFt)));
      setFhSpeedMph(Math.round(distanceFtToMph(fhPowerFt)));
    } else {
      setBhPowerFt(Math.round(mphToPotentialDistanceFt(bhSpeedMph) / 5) * 5);
      setFhPowerFt(Math.round(mphToPotentialDistanceFt(fhSpeedMph) / 5) * 5);
    }
    setPowerInputMode(nextMode);
  };

  const handleSaveProfile = async () => {
    await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        handedness,
        powerInputMode,
        bhMaxDistanceFt: bhPowerFt,
        fhMaxDistanceFt: fhPowerFt,
        bhSpeedMph,
        fhSpeedMph,
      }),
    });
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 2000);
  };

  const handleAddDisc = async (discId: string) => {
    if (!discId) return;
    const res = await fetch("/api/bag", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ discId, wear: "new" }),
    });
    if (res.ok) {
      const data = (await res.json()) as { items: BagDiscInput[] };
      setBag(data.items);
      if (previewRec?.disc.id === discId) setPreviewRec(null);
    }
  };

  const handleUpdateWear = async (bagItemId: string, wear: DiscWear) => {
    const res = await fetch(`/api/bag/${bagItemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wear }),
    });
    if (res.ok) {
      const data = (await res.json()) as { items: BagDiscInput[] };
      setBag(data.items);
    }
  };

  const handleRemoveItem = async (bagItemId: string) => {
    const res = await fetch(`/api/bag/${bagItemId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const data = (await res.json()) as { items: BagDiscInput[] };
      setBag(data.items);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Controls Bar */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h1 className="text-lg font-bold text-slate-100">
              Power-Aware Bag Analyzer
            </h1>
            <button
              type="button"
              onClick={handleSaveProfile}
              className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              {profileSaved ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Saved</span>
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" />
                  <span>Save Power</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="grid grid-cols-2 rounded-lg bg-slate-950 p-1 ring-1 ring-slate-800">
              {(["RH", "LH"] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHandedness(h)}
                  className={`rounded-md py-1 text-xs font-medium ${
                    handedness === h
                      ? "bg-slate-800 text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {h}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 rounded-lg bg-slate-950 p-1 ring-1 ring-slate-800">
              {(["COMBINED", "BH", "FH"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`rounded-md py-1 text-xs font-medium ${
                    mode === m
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {m === "COMBINED" ? "BH+FH" : m}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-3 lg:col-span-7">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-400">
              Power Input Mode
            </span>
            <div className="grid grid-cols-2 rounded-md bg-slate-950 p-0.5 ring-1 ring-slate-800">
              <button
                type="button"
                onClick={() => handleModeSwitch("distance")}
                className={`rounded px-2.5 py-0.5 text-[11px] font-medium ${
                  powerInputMode === "distance"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Distance (ft)
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch("mph")}
                className={`rounded px-2.5 py-0.5 text-[11px] font-medium ${
                  powerInputMode === "mph"
                    ? "bg-amber-500/20 text-amber-300"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                TechDisc (MPH)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {powerInputMode === "distance" ? (
              <>
                <div className="rounded-lg bg-slate-950/70 p-3 ring-1 ring-slate-800">
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-medium text-emerald-300">BH Max Power</span>
                    <span className="font-mono font-semibold text-slate-100">
                      {bhPowerFt} ft (~{Math.round(distanceFtToMph(bhPowerFt))} mph)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={140}
                    max={525}
                    step={5}
                    value={bhPowerFt}
                    onChange={(e) => setBhPowerFt(Number(e.target.value))}
                    className="w-full accent-emerald-400"
                  />
                </div>

                <div className="rounded-lg bg-slate-950/70 p-3 ring-1 ring-slate-800">
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-medium text-sky-300">FH Max Power</span>
                    <span className="font-mono font-semibold text-slate-100">
                      {fhPowerFt} ft (~{Math.round(distanceFtToMph(fhPowerFt))} mph)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={120}
                    max={475}
                    step={5}
                    value={fhPowerFt}
                    onChange={(e) => setFhPowerFt(Number(e.target.value))}
                    className="w-full accent-sky-400"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="rounded-lg bg-slate-950/70 p-3 ring-1 ring-slate-800">
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-medium text-emerald-300">BH Speed</span>
                    <span className="font-mono font-semibold text-slate-100">
                      {bhSpeedMph} mph (~
                      {Math.round(mphToPotentialDistanceFt(bhSpeedMph))} ft)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={28}
                    max={75}
                    step={1}
                    value={bhSpeedMph}
                    onChange={(e) => setBhSpeedMph(Number(e.target.value))}
                    className="w-full accent-emerald-400"
                  />
                </div>

                <div className="rounded-lg bg-slate-950/70 p-3 ring-1 ring-slate-800">
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-medium text-sky-300">FH Speed</span>
                    <span className="font-mono font-semibold text-slate-100">
                      {fhSpeedMph} mph (~
                      {Math.round(mphToPotentialDistanceFt(fhSpeedMph))} ft)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={25}
                    max={70}
                    step={1}
                    value={fhSpeedMph}
                    onChange={(e) => setFhSpeedMph(Number(e.target.value))}
                    className="w-full accent-sky-400"
                  />
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Split: Bag + Matrix vs. Flight Overlay + Recommendations */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-7">
          {/* 5x3 Effective Stability Matrix */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Effective Stability Matrix ({mode === "FH" ? `${handedness}FH ${fhPowerFt} ft` : `${handedness}BH ${bhPowerFt} ft`})
                </h2>
                <p className="text-xs text-slate-400">
                  Discs shift columns automatically as your arm speed changes.
                </p>
              </div>
              <div className="flex gap-2 text-[11px]">
                <span className="rounded bg-rose-500/15 px-2 py-0.5 text-rose-300">
                  OS: {analysis.balanceSummary.overstableCount}
                </span>
                <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                  Neutral: {analysis.balanceSummary.neutralCount}
                </span>
                <span className="rounded bg-sky-500/15 px-2 py-0.5 text-sky-300">
                  US: {analysis.balanceSummary.understableCount}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-2 text-left font-medium">Speed Tier</th>
                    {STABILITY_BUCKETS.map((b) => (
                      <th key={b.id} className="px-2 py-2 text-center font-medium">
                        {b.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {SPEED_TIERS.map((tier) => (
                    <tr key={tier.id}>
                      <td className="py-2.5 pr-2 font-medium text-slate-300 whitespace-nowrap">
                        {tier.label}
                      </td>
                      {STABILITY_BUCKETS.map((stab) => {
                        const cell = analysis.matrix.find(
                          (c) =>
                            c.speedTier === tier.id && c.stability === stab.id
                        );
                        const emptyCore =
                          cell && cell.discs.length === 0 && cell.isCoreForPower;
                        return (
                          <td key={stab.id} className="p-1.5 align-top">
                            <div
                              className={`min-h-[48px] rounded-lg p-1.5 ${
                                emptyCore
                                  ? "border border-dashed border-amber-500/40 bg-amber-500/5"
                                  : "bg-slate-950/70 ring-1 ring-slate-800/80"
                              }`}
                            >
                              {cell && cell.discs.length > 0 ? (
                                <div className="flex flex-wrap gap-1">
                                  {cell.discs.map((item) => (
                                    <span
                                      key={item.bagItemId}
                                      className="inline-flex items-center gap-1 rounded bg-slate-800 px-1.5 py-0.5 text-[11px] font-medium text-slate-100"
                                    >
                                      <span
                                        className="h-2 w-2 rounded-full"
                                        style={{
                                          backgroundColor:
                                            item.disc.accentColor ?? "#10b981",
                                        }}
                                      />
                                      {item.disc.model}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="block text-center text-[10px] text-slate-600">
                                  {emptyCore ? "Gap" : "—"}
                                </span>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Course Shot-Shape Coverage (BH + FH Combined) */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <h2 className="text-sm font-semibold text-slate-100">
              Fairway Shot-Shape Coverage ({mode === "COMBINED" ? "BH + FH Combined" : `${mode} Only`})
            </h2>
            <p className="mb-3 text-xs text-slate-400">
              Shows which throw + disc finishes Left, Straight, or Right across
              distance bands using your separate BH ({bhPowerFt} ft) and FH (
              {fhPowerFt} ft) powers.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-2 text-left font-medium">Distance</th>
                    {FINISH_LANES.map((l) => (
                      <th key={l.id} className="px-2 py-2 text-center font-medium">
                        {l.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {DISTANCE_BANDS.map((band) => (
                    <tr key={band.id}>
                      <td className="py-2 pr-2 font-mono text-slate-300 whitespace-nowrap">
                        {band.label}
                      </td>
                      {FINISH_LANES.map((lane) => {
                        const cell = analysis.shotCoverage.find(
                          (c) =>
                            c.distanceBand === band.id &&
                            c.finishLane === lane.id
                        );
                        return (
                          <td key={lane.id} className="p-1.5 align-top">
                            <div className="min-h-[42px] rounded-lg bg-slate-950/70 p-1.5 ring-1 ring-slate-800/80">
                              {cell && cell.coveredBy.length > 0 ? (
                                <div className="flex flex-wrap gap-1">
                                  {cell.coveredBy.slice(0, 3).map((hit, i) => (
                                    <span
                                      key={`${hit.bagItemId}-${hit.throwType}-${i}`}
                                      className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                        hit.throwType === "FH"
                                          ? "bg-sky-500/15 text-sky-300"
                                          : "bg-emerald-500/15 text-emerald-300"
                                      }`}
                                    >
                                      {hit.throwType}:{" "}
                                      {hit.discName.split(" ").slice(-1)[0]}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="block text-center text-[10px] text-slate-600">
                                  Uncovered
                                </span>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Bag Roster */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-100">
                Your Bag ({bag.length} discs)
              </h2>
              <div className="flex items-center gap-2">
                <select
                  value={addDiscId}
                  onChange={(e) => setAddDiscId(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
                >
                  {catalog.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.manufacturer} {d.model} ({d.speed}/{d.glide}/{d.turn}/
                      {d.fade})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleAddDisc(addDiscId)}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/40 hover:bg-emerald-500/30"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {analysis.evaluatedDiscs.map((item) => (
                <div
                  key={item.bagItemId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-950/70 px-3 py-2 text-xs ring-1 ring-slate-800"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{
                        backgroundColor: item.disc.accentColor ?? "#10b981",
                      }}
                    />
                    <div>
                      <span className="font-semibold text-slate-100">
                        {item.disc.manufacturer} {item.disc.model}
                      </span>
                      <span className="ml-2 font-mono text-[11px] text-slate-400">
                        Printed: {item.disc.speed}/{item.disc.glide}/
                        {item.disc.turn}/{item.disc.fade} → Eff:{" "}
                        <strong className="text-slate-200">
                          {item.primaryFlight.effective.effectiveTurn}/
                          {item.primaryFlight.effective.effectiveFade}
                        </strong>{" "}
                        (~{Math.round(item.primaryFlight.totalDistanceFt)} ft)
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={item.wear}
                      onChange={(e) =>
                        handleUpdateWear(
                          item.bagItemId,
                          e.target.value as DiscWear
                        )
                      }
                      className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200"
                    >
                      <option value="new">New</option>
                      <option value="seasoned">Seasoned</option>
                      <option value="beat-in">Beat-in</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.bagItemId)}
                      className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                      aria-label={`Remove ${item.disc.model}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Bag Overlay Chart + Warnings + Recommendations */}
        <div className="space-y-5 xl:col-span-5">
          <FlightChart2D
            layers={overlayLayers}
            maxRangeFt={460}
            heightClassName="h-[440px]"
          />

          {/* Overlaps & Power Warnings */}
          {(analysis.overlaps.length > 0 ||
            analysis.powerMismatches.length > 0) && (
            <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-amber-300">
                <AlertTriangle className="h-4 w-4" />
                Bag Diagnostics
              </h2>
              <ul className="space-y-1.5 text-xs text-amber-100/90">
                {analysis.powerMismatches.map((w) => (
                  <li key={`pm-${w.item.bagItemId}`}>• {w.message}</li>
                ))}
                {analysis.overlaps.map((o, i) => (
                  <li key={`ov-${i}`}>• Overlap: {o.message}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Power-Aware Recommendations */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <Sparkles className="h-4 w-4 text-emerald-400" />
                Recommended Discs for Your Gaps
              </h2>
              {previewRec && (
                <button
                  type="button"
                  onClick={() => setPreviewRec(null)}
                  className="text-xs text-amber-300 hover:underline"
                >
                  Clear preview
                </button>
              )}
            </div>

            {analysis.gaps.length === 0 ? (
              <p className="text-xs text-slate-400">
                Your core slots are well covered for your current power!
              </p>
            ) : (
              <div className="space-y-4">
                {analysis.gaps.map((gap) => (
                  <div
                    key={`${gap.speedTier}-${gap.stability}`}
                    className="rounded-lg bg-slate-950/70 p-3 ring-1 ring-slate-800"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold capitalize text-slate-200">
                        Missing: {gap.stability} {gap.speedTier}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium uppercase ${
                          gap.priority === "high"
                            ? "bg-amber-500/20 text-amber-300"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {gap.priority} priority
                      </span>
                    </div>
                    <p className="mb-2.5 text-[11px] text-slate-400">
                      {gap.reason}
                    </p>

                    <div className="space-y-1.5">
                      {gap.recommendations.map((rec) => {
                        const isPreviewing = previewRec?.disc.id === rec.disc.id;
                        return (
                          <div
                            key={rec.disc.id}
                            className="flex items-center justify-between gap-2 rounded-md bg-slate-900 px-2.5 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-medium text-slate-100">
                                {rec.disc.manufacturer} {rec.disc.model}{" "}
                                <span className="font-mono text-[11px] text-slate-400">
                                  ({rec.disc.speed}/{rec.disc.glide}/
                                  {rec.disc.turn}/{rec.disc.fade})
                                </span>
                              </div>
                              <div className="truncate text-[10px] text-slate-400">
                                {rec.reason}
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewRec(isPreviewing ? null : rec)
                                }
                                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] ${
                                  isPreviewing
                                    ? "bg-amber-400/20 text-amber-300"
                                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                                }`}
                              >
                                <Eye className="h-3 w-3" />
                                Preview
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAddDisc(rec.disc.id)}
                                className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-1 text-[11px] text-emerald-300 hover:bg-emerald-500/30"
                              >
                                <Plus className="h-3 w-3" />
                                Add
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
