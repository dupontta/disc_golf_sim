"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, Compass, Plus, Search, Terminal } from "lucide-react";
import { DiscVisual } from "./DiscVisual";
import type { CatalogDisc } from "@/db/queries";

interface DiscCatalogClientProps {
  discs: CatalogDisc[];
  initialBagDiscIds: string[];
}

export function DiscCatalogClient({
  discs,
  initialBagDiscIds,
}: DiscCatalogClientProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [manufacturer, setManufacturer] = useState("all");
  const [baggedIds, setBaggedIds] = useState<Set<string>>(
    () => new Set(initialBagDiscIds)
  );
  const [addingId, setAddingId] = useState<string | null>(null);

  const manufacturers = useMemo(() => {
    return Array.from(new Set(discs.map((d) => d.manufacturer))).sort();
  }, [discs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return discs.filter((d) => {
      if (category !== "all" && d.category !== category) return false;
      if (manufacturer !== "all" && d.manufacturer !== manufacturer) return false;
      if (!q) return true;
      return (
        d.model.toLowerCase().includes(q) ||
        d.manufacturer.toLowerCase().includes(q) ||
        (d.pdgaCertNumber?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [discs, query, category, manufacturer]);

  const addToBag = async (discId: string) => {
    setAddingId(discId);
    try {
      const res = await fetch("/api/bag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discId, wear: "new" }),
      });
      if (res.ok) {
        setBaggedIds((prev) => new Set(prev).add(discId));
      }
    } finally {
      setAddingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & PDGA Sync Note */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-slate-100">
            PDGA Approved Disc Catalog
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Showing {filtered.length} of {discs.length} stored discs with PDGA
            physical dimensions and flight profiles.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg bg-slate-950 px-3 py-2 text-xs text-slate-300 ring-1 ring-slate-800">
          <Terminal className="h-4 w-4 text-emerald-400 shrink-0" />
          <div>
            <span className="text-slate-400">Weekly PDGA sync: </span>
            <code className="font-mono text-emerald-300">npm run sync:pdga</code>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search mold, brand, or PDGA cert #..."
            className="w-full rounded-lg border border-slate-800 bg-slate-900/80 py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
        >
          <option value="all">All Categories</option>
          <option value="Putter">Putter (1–3)</option>
          <option value="Midrange">Midrange (4–5)</option>
          <option value="Fairway Driver">Fairway Driver (6–8)</option>
          <option value="Control Driver">Control Driver (9–10)</option>
          <option value="Distance Driver">Distance Driver (11–14)</option>
        </select>

        <select
          value={manufacturer}
          onChange={(e) => setManufacturer(e.target.value)}
          className="rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
        >
          <option value="all">All Manufacturers ({manufacturers.length})</option>
          {manufacturers.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      {/* Disc Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((disc) => (
          <div
            key={disc.id}
            className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/50 p-4 transition hover:border-slate-700"
          >
            <div>
              <div className="flex items-start gap-3.5">
                <DiscVisual disc={disc} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium text-slate-400">
                      {disc.manufacturer}
                    </span>
                    <span className="shrink-0 rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                      PDGA #{disc.pdgaCertNumber ?? "—"}
                    </span>
                  </div>
                  <h2 className="truncate text-lg font-bold text-slate-100">
                    {disc.model}
                  </h2>
                  <p className="text-xs text-slate-400">{disc.category}</p>

                  <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-xs">
                    <span className="rounded bg-slate-950 px-2 py-0.5 text-emerald-300 ring-1 ring-slate-800">
                      {disc.speed}
                    </span>
                    <span className="rounded bg-slate-950 px-2 py-0.5 text-slate-200 ring-1 ring-slate-800">
                      {disc.glide}
                    </span>
                    <span className="rounded bg-slate-950 px-2 py-0.5 text-sky-300 ring-1 ring-slate-800">
                      {disc.turn}
                    </span>
                    <span className="rounded bg-slate-950 px-2 py-0.5 text-amber-300 ring-1 ring-slate-800">
                      {disc.fade}
                    </span>
                  </div>
                </div>
              </div>

              {/* PDGA Physical Spec Grid */}
              <div className="mt-3 grid grid-cols-4 gap-1.5 rounded-lg bg-slate-950/80 p-2 text-center text-[11px] ring-1 ring-slate-800/80">
                <div>
                  <div className="text-[10px] text-slate-500">Diameter</div>
                  <div className="font-mono text-slate-200">
                    {disc.diameterCm ?? "—"} cm
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Rim Width</div>
                  <div className="font-mono text-slate-200">
                    {disc.rimThicknessCm ?? "—"} cm
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Rim Depth</div>
                  <div className="font-mono text-slate-200">
                    {disc.rimDepthCm ?? "—"} cm
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Max Wt</div>
                  <div className="font-mono text-slate-200">
                    {disc.maxWeightGrams ?? "—"} g
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 pt-2">
              <Link
                href={`/?disc=${encodeURIComponent(disc.id)}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
              >
                <Compass className="h-3.5 w-3.5 text-emerald-400" />
                <span>Simulate Throw</span>
              </Link>

              <button
                type="button"
                onClick={() => addToBag(disc.id)}
                disabled={addingId === disc.id}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/40 transition hover:bg-emerald-500/25 disabled:opacity-50"
              >
                {baggedIds.has(disc.id) ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>In Bag</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add to Bag</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
