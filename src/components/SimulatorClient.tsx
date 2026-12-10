"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Info, Plus, RotateCcw, Save } from "lucide-react";
import { DiscVisual } from "./DiscVisual";
import { FlightChart2D, type FlightLayer } from "./FlightChart2D";
import {
  distanceFtToMph,
  estimateSpinRpm,
  mphToPotentialDistanceFt,
  simulateFlight,
} from "@/lib/flight-sim/engine";
import type {
  DiscWear,
  Handedness,
  PlayerProfile,
  PowerInputMode,
} from "@/lib/flight-sim/types";
import type { CatalogDisc } from "@/db/queries";
import { WindControls } from "./WindControls";

interface SimulatorClientProps {
  discs: CatalogDisc[];
  initialProfile: PlayerProfile;
  initialBagDiscIds: string[];
}

type ViewMode = "BH" | "FH" | "BOTH";

export function SimulatorClient({
  discs,
  initialProfile,
  initialBagDiscIds,
}: SimulatorClientProps) {
  const searchParams = useSearchParams();
  const requestedDiscId = searchParams.get("disc");

  const defaultDisc =
    discs.find((d) => d.id === requestedDiscId) ??
    discs.find((d) => d.id === "discraft-luna") ??
    discs[0];

  const [selectedDiscId, setSelectedDiscId] = useState(defaultDisc?.id ?? "");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  // Player & throw controls
  const [handedness, setHandedness] = useState<Handedness>(
    initialProfile.handedness
  );
  const [powerInputMode, setPowerInputMode] = useState<PowerInputMode>(
    initialProfile.powerInputMode
  );
  const [viewMode, setViewMode] = useState<ViewMode>("BOTH");
  const [bhPowerFt, setBhPowerFt] = useState(initialProfile.bhMaxDistanceFt);
  const [fhPowerFt, setFhPowerFt] = useState(initialProfile.fhMaxDistanceFt);
  const [bhSpeedMph, setBhSpeedMph] = useState(initialProfile.bhSpeedMph);
  const [fhSpeedMph, setFhSpeedMph] = useState(initialProfile.fhSpeedMph);
  const [customSpinRpm, setCustomSpinRpm] = useState<number | null>(null);
  const [launchDeg, setLaunchDeg] = useState(initialProfile.defaultLaunchDeg);
  const [hyzerDeg, setHyzerDeg] = useState(initialProfile.defaultHyzerDeg);
  const [noseDeg, setNoseDeg] = useState(initialProfile.defaultNoseDeg);
  const [fhSpinFactor, setFhSpinFactor] = useState(initialProfile.fhSpinFactor);
  const [wear, setWear] = useState<DiscWear>("new");
  const [showMath, setShowMath] = useState(true);
  const [windMph, setWindMph] = useState(0);
  const [windAngleDeg, setWindAngleDeg] = useState(0);
  const [weightGrams, setWeightGrams] = useState<number | null>(null);

  const [baggedIds, setBaggedIds] = useState<Set<string>>(
    () => new Set(initialBagDiscIds)
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [addingToBag, setAddingToBag] = useState(false);

  const selectedDisc =
    discs.find((d) => d.id === selectedDiscId) ?? discs[0];

  const filteredDiscs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return discs.filter((d) => {
      if (categoryFilter !== "all" && d.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        d.model.toLowerCase().includes(q) ||
        d.manufacturer.toLowerCase().includes(q)
      );
    });
  }, [discs, search, categoryFilter]);

  const bhFlight = useMemo(() => {
    if (!selectedDisc) return null;
    return simulateFlight(selectedDisc, {
      handedness,
      throwType: "BH",
      powerInputMode,
      maxDistanceFt: bhPowerFt,
      speedMph: bhSpeedMph,
      spinRpm: powerInputMode === "mph" && customSpinRpm ? customSpinRpm : undefined,
      launchAngleDeg: launchDeg,
      hyzerAngleDeg: hyzerDeg,
      noseAngleDeg: noseDeg,
      wear,
      fhSpinFactor,
      windMph,
      windAngleDeg,
      weightGrams,
    });
  }, [
    selectedDisc,
    handedness,
    powerInputMode,
    bhPowerFt,
    bhSpeedMph,
    customSpinRpm,
    launchDeg,
    hyzerDeg,
    noseDeg,
    wear,
    fhSpinFactor,
    windMph,
    windAngleDeg,
    weightGrams,
  ]);

  const fhFlight = useMemo(() => {
    if (!selectedDisc) return null;
    return simulateFlight(selectedDisc, {
      handedness,
      throwType: "FH",
      powerInputMode,
      maxDistanceFt: fhPowerFt,
      speedMph: fhSpeedMph,
      spinRpm: powerInputMode === "mph" && customSpinRpm ? customSpinRpm : undefined,
      launchAngleDeg: launchDeg,
      hyzerAngleDeg: hyzerDeg,
      noseAngleDeg: noseDeg,
      wear,
      fhSpinFactor,
      windMph,
      windAngleDeg,
      weightGrams,
    });
  }, [
    selectedDisc,
    handedness,
    powerInputMode,
    fhPowerFt,
    fhSpeedMph,
    customSpinRpm,
    launchDeg,
    hyzerDeg,
    noseDeg,
    wear,
    fhSpinFactor,
    windMph,
    windAngleDeg,
    weightGrams,
  ]);

  const layers: FlightLayer[] = useMemo(() => {
    const list: FlightLayer[] = [];
    const bhBadge =
      powerInputMode === "mph" ? `${bhSpeedMph} mph` : `${bhPowerFt} ft`;
    const fhBadge =
      powerInputMode === "mph" ? `${fhSpeedMph} mph` : `${fhPowerFt} ft`;
    if ((viewMode === "BH" || viewMode === "BOTH") && bhFlight) {
      list.push({
        id: "bh",
        label: `${handedness}BH (${bhBadge})`,
        color: "#10b981",
        flight: bhFlight,
      });
    }
    if ((viewMode === "FH" || viewMode === "BOTH") && fhFlight) {
      list.push({
        id: "fh",
        label: `${handedness}FH (${fhBadge})`,
        color: "#38bdf8",
        dashed: viewMode === "BOTH",
        flight: fhFlight,
      });
    }
    return list;
  }, [
    viewMode,
    bhFlight,
    fhFlight,
    handedness,
    powerInputMode,
    bhPowerFt,
    fhPowerFt,
    bhSpeedMph,
    fhSpeedMph,
  ]);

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

  const saveProfile = async () => {
    setSavingProfile(true);
    try {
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
          defaultLaunchDeg: launchDeg,
          defaultHyzerDeg: hyzerDeg,
          defaultNoseDeg: noseDeg,
          fhSpinFactor,
        }),
      });
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2000);
    } finally {
      setSavingProfile(false);
    }
  };

  const addCurrentDiscToBag = async () => {
    if (!selectedDisc) return;
    setAddingToBag(true);
    try {
      const res = await fetch("/api/bag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discId: selectedDisc.id, wear }),
      });
      if (res.ok) {
        setBaggedIds((prev) => new Set(prev).add(selectedDisc.id));
      }
    } finally {
      setAddingToBag(false);
    }
  };

  const handleDiscSelect = (discId: string) => {
    setSelectedDiscId(discId);
    setWeightGrams(null);
  };

  const primaryFlight = viewMode === "FH" ? fhFlight : bhFlight;

  if (!selectedDisc || !primaryFlight) {
    return (
      <div className="p-8 text-center text-slate-400">No discs found in database.</div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Sidebar: Disc Picker & Throw Controls */}
      <div className="space-y-4 lg:col-span-5">
        {/* Selected Disc Card */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-start gap-4">
            <DiscVisual disc={selectedDisc} size="md" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  {selectedDisc.manufacturer}
                </p>
                <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                  {selectedDisc.category}
                </span>
              </div>
              <h1 className="truncate text-xl font-bold text-slate-100">
                {selectedDisc.model}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-xs">
                <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-200">
                  SPD {selectedDisc.speed}
                </span>
                <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-200">
                  GLD {selectedDisc.glide}
                </span>
                <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-200">
                  TRN {selectedDisc.turn}
                </span>
                <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-200">
                  FAD {selectedDisc.fade}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                <span>PDGA #{selectedDisc.pdgaCertNumber ?? "—"}</span>
                <span>•</span>
                <span>Rim {selectedDisc.rimThicknessCm ?? "—"} cm</span>
                <span>•</span>
                <span>Max {selectedDisc.maxWeightGrams ?? "—"} g</span>
                <span>•</span>
                <span>Selected weight: {weightGrams ?? selectedDisc.maxWeightGrams ?? 175} g</span>
              </div>
              <input
                type="range"
                min={130}
                max={selectedDisc.maxWeightGrams ?? 200}
                step={1}
                value={weightGrams ?? selectedDisc.maxWeightGrams ?? 175}
                onChange={(e) => setWeightGrams(Number(e.target.value))}
                className="w-full accent-emerald-400"
              />
            </div>
          </div>

          <div className="mt-3">
            <DiscVisual disc={selectedDisc} showTopDown={false} showRimProfile />
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={addCurrentDiscToBag}
              disabled={addingToBag}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/40 transition hover:bg-emerald-500/25 disabled:opacity-50"
            >
              {baggedIds.has(selectedDisc.id) ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>In Bag (Add Another)</span>
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add to Bag</span>
                </>
              )}
            </button>
            <span className="text-[11px] text-slate-500">
              Effective:{" "}
              <strong className="font-mono text-slate-300">
                {primaryFlight.effective.effectiveTurn} /{" "}
                {primaryFlight.effective.effectiveFade}
              </strong>
            </span>
          </div>
        </div>

        {/* Player Power & Throw Form Controls */}
        <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100">
              Throw & Power Controls
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setLaunchDeg(9);
                  setHyzerDeg(0);
                  setNoseDeg(0);
                  setWear("new");
                  setFhSpinFactor(0.4);
                  setCustomSpinRpm(null);
                }}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                <RotateCcw className="h-3 w-3" />
                Reset angles
              </button>
              <button
                type="button"
                onClick={saveProfile}
                disabled={savingProfile}
                className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
              >
                {profileSaved ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" />
                    <span className="text-emerald-300">Saved</span>
                  </>
                ) : (
                  <>
                    <Save className="h-3 w-3" />
                    <span>Save Profile</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Handedness & Throw View */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-400">
                Handedness
              </label>
              <div className="grid grid-cols-2 rounded-lg bg-slate-950 p-1 ring-1 ring-slate-800">
                {(["RH", "LH"] as const).map((hand) => (
                  <button
                    key={hand}
                    type="button"
                    onClick={() => setHandedness(hand)}
                    className={`rounded-md py-1 text-xs font-medium transition ${
                      handedness === hand
                        ? "bg-slate-800 text-white"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {hand === "RH" ? "Righty (RH)" : "Lefty (LH)"}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-400">
                Trajectory View
              </label>
              <div className="grid grid-cols-3 rounded-lg bg-slate-950 p-1 ring-1 ring-slate-800">
                {(["BH", "FH", "BOTH"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setViewMode(mode)}
                    className={`rounded-md py-1 text-xs font-medium transition ${
                      viewMode === mode
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {mode === "BOTH" ? "Both" : mode}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Power Input Mode + Separate BH & FH Sliders */}
          <div className="space-y-3 rounded-lg bg-slate-950/70 p-3 ring-1 ring-slate-800/80">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-400">
                Power Input Mode
              </span>
              <div className="grid grid-cols-2 rounded-md bg-slate-900 p-0.5 ring-1 ring-slate-800">
                <button
                  type="button"
                  onClick={() => handleModeSwitch("distance")}
                  className={`rounded px-2.5 py-0.5 text-[11px] font-medium transition ${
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
                  className={`rounded px-2.5 py-0.5 text-[11px] font-medium transition ${
                    powerInputMode === "mph"
                      ? "bg-amber-500/20 text-amber-300"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  TechDisc (MPH)
                </button>
              </div>
            </div>

            {powerInputMode === "distance" ? (
              <>
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-medium text-emerald-300">
                      Backhand Max Distance
                    </span>
                    <span className="font-mono font-semibold text-slate-100">
                      {bhPowerFt} ft{" "}
                      <span className="text-[11px] font-normal text-slate-400">
                        (~{Math.round(distanceFtToMph(bhPowerFt))} mph)
                      </span>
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

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-medium text-sky-300">
                      Forehand Max Distance
                    </span>
                    <span className="font-mono font-semibold text-slate-100">
                      {fhPowerFt} ft{" "}
                      <span className="text-[11px] font-normal text-slate-400">
                        (~{Math.round(distanceFtToMph(fhPowerFt))} mph)
                      </span>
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
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-medium text-emerald-300">
                      Backhand Launch Speed
                    </span>
                    <span className="font-mono font-semibold text-slate-100">
                      {bhSpeedMph} mph{" "}
                      <span className="text-[11px] font-normal text-slate-400">
                        (~{Math.round(mphToPotentialDistanceFt(bhSpeedMph))} ft clean)
                      </span>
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

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-medium text-sky-300">
                      Forehand Launch Speed
                    </span>
                    <span className="font-mono font-semibold text-slate-100">
                      {fhSpeedMph} mph{" "}
                      <span className="text-[11px] font-normal text-slate-400">
                        (~{Math.round(mphToPotentialDistanceFt(fhSpeedMph))} ft clean)
                      </span>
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

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-medium text-amber-300">
                      Spin RPM (TechDisc){" "}
                      {customSpinRpm !== null && (
                        <button
                          type="button"
                          onClick={() => setCustomSpinRpm(null)}
                          className="ml-1 text-[10px] font-normal text-slate-400 underline hover:text-slate-200"
                        >
                          auto
                        </button>
                      )}
                    </span>
                    <span className="font-mono font-semibold text-slate-100">
                      {customSpinRpm ??
                        estimateSpinRpm(
                          viewMode === "FH" ? fhSpeedMph : bhSpeedMph,
                          viewMode === "FH" ? "FH" : "BH",
                          fhSpinFactor
                        )}{" "}
                      rpm{" "}
                      <span className="text-[11px] font-normal text-slate-400">
                        {customSpinRpm === null ? "(empirical auto)" : "(manual)"}
                      </span>
                    </span>
                  </div>
                  <input
                    type="range"
                    min={450}
                    max={1550}
                    step={25}
                    value={
                      customSpinRpm ??
                      estimateSpinRpm(
                        viewMode === "FH" ? fhSpeedMph : bhSpeedMph,
                        viewMode === "FH" ? "FH" : "BH",
                        fhSpinFactor
                      )
                    }
                    onChange={(e) => setCustomSpinRpm(Number(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                </div>
              </>
            )}
          </div>

          {/* TechDisc / Release Angle Controls */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-slate-300">Launch Angle</span>
                <span className="font-mono text-slate-200">{launchDeg}°</span>
              </div>
              <input
                type="range"
                min={-5}
                max={25}
                step={0.5}
                value={launchDeg}
                onChange={(e) => setLaunchDeg(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-slate-300">Release (Hyzer)</span>
                <span className="font-mono text-slate-200">
                  {hyzerDeg > 0
                    ? `${hyzerDeg}° Hyz`
                    : hyzerDeg < 0
                    ? `${Math.abs(hyzerDeg)}° Anh`
                    : "0° Flat"}
                </span>
              </div>
              <input
                type="range"
                min={-25}
                max={30}
                step={1}
                value={hyzerDeg}
                onChange={(e) => setHyzerDeg(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-slate-300">Nose Angle</span>
                <span className="font-mono text-slate-200">
                  {noseDeg > 0 ? `+${noseDeg}°` : `${noseDeg}°`}
                </span>
              </div>
              <input
                type="range"
                min={-6}
                max={10}
                step={0.5}
                value={noseDeg}
                onChange={(e) => setNoseDeg(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-400">
                Disc Wear
              </label>
              <div className="grid grid-cols-3 rounded-lg bg-slate-950 p-1 ring-1 ring-slate-800">
                {(["new", "seasoned", "beat-in"] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setWear(w)}
                    className={`rounded-md py-1 text-xs capitalize transition ${
                      wear === w
                        ? "bg-slate-800 text-white"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-slate-400">FH Spin / Torque</span>
                <span className="font-mono text-slate-300">
                  {fhSpinFactor === 0
                    ? "Pro Clean"
                    : fhSpinFactor <= 0.45
                    ? "Normal FH"
                    : "High OAT"}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={fhSpinFactor}
                onChange={(e) => setFhSpinFactor(Number(e.target.value))}
                className="w-full accent-sky-400"
              />
            </div>
          </div>
        </div>

        {/* Weather & Wind Controls */}
        <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <h2 className="text-sm font-semibold text-slate-100">
              Weather & Wind Controls
            </h2>
            <WindControls windMph={windMph} windAngleDeg={windAngleDeg} onWindMphChange={setWindMph} onWindAngleChange={setWindAngleDeg} />
        </div>

        {/* Quick Disc Selector List */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-100">
              Select PDGA Disc ({filteredDiscs.length})
            </h2>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-200"
            >
              <option value="all">All Categories</option>
              <option value="Putter">Putter</option>
              <option value="Midrange">Midrange</option>
              <option value="Fairway Driver">Fairway Driver</option>
              <option value="Control Driver">Control Driver</option>
              <option value="Distance Driver">Distance Driver</option>
            </select>
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search mold or brand (e.g. Luna, Buzzz, Innova)..."
            className="mb-2.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
            {filteredDiscs.map((d) => {
              const active = d.id === selectedDisc.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => handleDiscSelect(d.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition ${
                    active
                      ? "bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-500/40"
                      : "hover:bg-slate-800/70 text-slate-300"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: d.accentColor }}
                    />
                    <span className="truncate font-medium">{d.model}</span>
                    <span className="truncate text-[11px] text-slate-500">
                      {d.manufacturer}
                    </span>
                  </div>
                  <span className="ml-2 shrink-0 font-mono text-[11px] text-slate-400">
                    {d.speed}/{d.glide}/{d.turn}/{d.fade}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Main Column: 2D Top-Down Field + Live Math Breakdown */}
      <div className="space-y-4 lg:col-span-7">
        <FlightChart2D layers={layers} maxRangeFt={500} />

        {/* Power & Math Learning Breakdown */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <button
            type="button"
            onClick={() => setShowMath((s) => !s)}
            className="flex w-full items-center justify-between text-left"
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Info className="h-4 w-4 text-emerald-400" />
              Under the Hood: Power & Roll-Physics Math
            </span>
            <span className="text-xs text-slate-400">
              {showMath ? "Hide" : "Show"}
            </span>
          </button>

          {showMath && (
            <div className="mt-3 space-y-3 border-t border-slate-800 pt-3 text-xs text-slate-300">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-lg bg-slate-950 p-2.5 ring-1 ring-slate-800">
                  <div className="text-[10px] uppercase text-slate-500">
                    Est. Arm Speed
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-emerald-300">
                    {primaryFlight.effective.effectiveArmSpeed}
                    {primaryFlight.effective.effectiveAirSpeed !==
                      primaryFlight.effective.effectiveArmSpeed && (
                      <span className="ml-1.5 text-xs font-normal text-amber-300">
                        ({primaryFlight.effective.effectiveAirSpeed} air)
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    ~{Math.round(primaryFlight.effective.estimatedMph)} mph •{" "}
                    {primaryFlight.physics.launchAngleDeg}° launch
                  </div>
                </div>

                <div className="rounded-lg bg-slate-950 p-2.5 ring-1 ring-slate-800">
                  <div className="text-[10px] uppercase text-slate-500">
                    Speed Delta
                  </div>
                  <div
                    className={`mt-0.5 font-mono text-sm font-semibold ${
                      primaryFlight.effective.speedDelta <= -2
                        ? "text-amber-300"
                        : "text-slate-100"
                    }`}
                  >
                    {primaryFlight.effective.speedDelta > 0 ? "+" : ""}
                    {primaryFlight.effective.speedDelta}
                  </div>
                  <div className="text-[10px] capitalize text-slate-500">
                    {primaryFlight.effective.powerAssessment}
                  </div>
                </div>

                <div className="rounded-lg bg-slate-950 p-2.5 ring-1 ring-slate-800">
                  <div className="text-[10px] uppercase text-slate-500">
                    Effective Stability
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-sky-300">
                    {primaryFlight.effective.effectiveTurn} /{" "}
                    {primaryFlight.effective.effectiveFade}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Net: {primaryFlight.effective.netStability}
                  </div>
                </div>

                <div className="rounded-lg bg-slate-950 p-2.5 ring-1 ring-slate-800">
                  <div className="text-[10px] uppercase text-slate-500">
                    Spin Rate
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-slate-100">
                    {primaryFlight.effective.spinRpm} rpm
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {primaryFlight.effective.rpmPerMph} rpm/mph (
                    {handedness}
                    {primaryFlight.input.throwType})
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-slate-950/90 p-3 font-mono text-[11px] leading-relaxed text-slate-400 ring-1 ring-slate-800">
                <div className="mb-1 font-sans text-xs font-medium text-slate-200">
                  Roll-Physics Phase Telemetry ({handedness}
                  {primaryFlight.input.throwType}):
                </div>
                <div>
                  Drag Decay k={primaryFlight.physics.dragDecayK} • Peak Turn:{" "}
                  {primaryFlight.physics.peakTurnFt} ft @{" "}
                  {Math.round(primaryFlight.physics.peakTurnAtDownrangeFt)} ft
                  downrange
                </div>
                <div>
                  Disc Roll: {primaryFlight.input.hyzerAngleDeg}° release →{" "}
                  {primaryFlight.physics.maxRollTurnDeg}° max turn →{" "}
                  {primaryFlight.physics.finalRollFadeDeg > 0 ? "+" : ""}
                  {primaryFlight.physics.finalRollFadeDeg}° fade → Landing (
                  {primaryFlight.landing.xFt}, {primaryFlight.landing.yFt})
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
