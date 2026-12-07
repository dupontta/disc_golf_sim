"use client";

import { useState } from "react";
import type { FlightPoint, Point2D, SimulatedFlight } from "@/lib/flight-sim/types";

export interface FlightLayer {
  id: string;
  label: string;
  color: string;
  dashed?: boolean;
  flight: SimulatedFlight;
}

interface FlightChart2DProps {
  layers: FlightLayer[];
  maxRangeFt?: number;
  heightClassName?: string;
  onPointSelect?: (pt: FlightPoint | null) => void;
}

const SVG_WIDTH = 440;
const SVG_HEIGHT = 580;
const PAD_X = 32;
const PAD_TOP = 26;
const PAD_BOTTOM = 34;

export function FlightChart2D({
  layers,
  maxRangeFt = 500,
  heightClassName = "h-[520px]",
}: FlightChart2DProps) {
  const [hovered, setHovered] = useState<{
    layerLabel: string;
    color: string;
    point: FlightPoint;
  } | null>(null);

  const lateralMaxFt = 180; // -180 ft left to +180 ft right
  const plotW = SVG_WIDTH - PAD_X * 2;
  const plotH = SVG_HEIGHT - PAD_TOP - PAD_BOTTOM;

  const toSvg = (pt: Point2D) => {
    const x = PAD_X + ((pt.xFt + lateralMaxFt) / (lateralMaxFt * 2)) * plotW;
    const y = SVG_HEIGHT - PAD_BOTTOM - (pt.yFt / maxRangeFt) * plotH;
    return { x, y };
  };

  const distanceRings = [100, 200, 300, 400, 500].filter(
    (d) => d <= maxRangeFt
  );
  const lateralLines = [-150, -100, -50, 50, 100, 150];
  const origin = toSvg({ xFt: 0, yFt: 0 });

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (layers.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = SVG_WIDTH / rect.width;
    const scaleY = SVG_HEIGHT / rect.height;
    const svgX = (e.clientX - rect.left) * scaleX;
    const svgY = (e.clientY - rect.top) * scaleY;

    let bestDist = Number.POSITIVE_INFINITY;
    let bestMatch: typeof hovered = null;

    for (const layer of layers) {
      for (const pt of layer.flight.points) {
        const p = toSvg(pt);
        const d = Math.hypot(p.x - svgX, p.y - svgY);
        if (d < bestDist) {
          bestDist = d;
          bestMatch = {
            layerLabel: layer.label,
            color: layer.color,
            point: pt,
          };
        }
      }
    }

    if (bestMatch && bestDist < 42) {
      setHovered(bestMatch);
    } else {
      setHovered(null);
    }
  };

  return (
    <div className="relative flex flex-col rounded-xl border border-slate-800 bg-slate-950/90 p-3">
      {/* Legend & Live Hover Readout */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          {layers.map((layer) => (
            <div key={layer.id} className="flex items-center gap-1.5">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: layer.color }}
              />
              <span className="font-medium text-slate-200">{layer.label}</span>
              <span className="text-slate-400">
                ({Math.round(layer.flight.totalDistanceFt)} ft)
              </span>
            </div>
          ))}
        </div>

        {hovered ? (
          <div className="rounded-md bg-slate-900 px-2.5 py-1 font-mono text-[11px] text-slate-200 ring-1 ring-slate-700">
            <span style={{ color: hovered.color }}>{hovered.layerLabel}</span>:{" "}
            {Math.round(hovered.point.yFt)} ft fwd,{" "}
            {hovered.point.xFt === 0
              ? "0 ft"
              : `${Math.abs(Math.round(hovered.point.xFt))} ft ${
                  hovered.point.xFt > 0 ? "R" : "L"
                }`}{" "}
            • Roll {hovered.point.rollDeg > 0 ? "+" : ""}
            {Math.round(hovered.point.rollDeg)}°
          </div>
        ) : (
          <span className="text-[11px] text-slate-500">
            Hover path to inspect coordinates
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        className={`w-full ${heightClassName} select-none`}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHovered(null)}
      >
        <defs>
          <linearGradient id="fairwayGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#020617" />
          </linearGradient>
          <clipPath id="plotClip">
            <rect
              x={PAD_X}
              y={PAD_TOP}
              width={plotW}
              height={plotH}
              rx="10"
            />
          </clipPath>
        </defs>

        {/* Fairway canvas */}
        <rect
          x={PAD_X}
          y={PAD_TOP}
          width={plotW}
          height={plotH}
          rx="10"
          fill="url(#fairwayGrad)"
          stroke="#1e293b"
          strokeWidth="1.2"
        />

        <g clipPath="url(#plotClip)">
          {/* Subtle 60 ft fairway corridor */}
          <rect
            x={toSvg({ xFt: -30, yFt: 0 }).x}
            y={PAD_TOP}
            width={
              toSvg({ xFt: 30, yFt: 0 }).x - toSvg({ xFt: -30, yFt: 0 }).x
            }
            height={plotH}
            fill="#10b981"
            fillOpacity="0.04"
          />

          {/* Lateral grid lines */}
          {lateralLines.map((lat) => {
            const x = toSvg({ xFt: lat, yFt: 0 }).x;
            return (
              <line
                key={lat}
                x1={x}
                y1={PAD_TOP}
                x2={x}
                y2={SVG_HEIGHT - PAD_BOTTOM}
                stroke="#1e293b"
                strokeWidth="1"
                strokeDasharray="3 5"
              />
            );
          })}

          {/* Centerline */}
          <line
            x1={origin.x}
            y1={PAD_TOP}
            x2={origin.x}
            y2={SVG_HEIGHT - PAD_BOTTOM}
            stroke="#334155"
            strokeWidth="1.2"
            strokeDasharray="5 5"
          />

          {/* Concentric distance arcs from teepad */}
          {distanceRings.map((dist) => {
            const leftEdge = toSvg({ xFt: -dist, yFt: 0 });
            const topApex = toSvg({ xFt: 0, yFt: dist });
            const rx = origin.x - leftEdge.x;
            const ry = origin.y - topApex.y;
            return (
              <g key={dist}>
                <ellipse
                  cx={origin.x}
                  cy={origin.y}
                  rx={rx}
                  ry={ry}
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="1.1"
                />
                <text
                  x={origin.x + 5}
                  y={topApex.y + 12}
                  fill="#64748b"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  {dist} ft
                </text>
              </g>
            );
          })}

          {/* Flight Paths */}
          {layers.map((layer) => {
            const pts = layer.flight.points.map(toSvg);
            if (pts.length === 0) return null;
            const d = pts
              .map(
                (p, idx) =>
                  `${idx === 0 ? "M" : "L"} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`
              )
              .join(" ");
            const pEnd = pts[pts.length - 1];

            return (
              <g key={layer.id}>
                {/* Soft glow */}
                <path
                  d={d}
                  fill="none"
                  stroke={layer.color}
                  strokeWidth="6"
                  strokeOpacity="0.14"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Main trajectory curve */}
                <path
                  d={d}
                  fill="none"
                  stroke={layer.color}
                  strokeWidth="2.8"
                  strokeDasharray={layer.dashed ? "6 4" : undefined}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Landing marker */}
                <circle
                  cx={pEnd.x}
                  cy={pEnd.y}
                  r="5"
                  fill={layer.color}
                  stroke="#020617"
                  strokeWidth="1.5"
                />
                <text
                  x={pEnd.x + (pEnd.x > SVG_WIDTH - 95 ? -8 : 8)}
                  y={pEnd.y - 6}
                  textAnchor={pEnd.x > SVG_WIDTH - 95 ? "end" : "start"}
                  fill={layer.color}
                  fontSize="10.5"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  {Math.round(layer.flight.totalDistanceFt)}ft
                </text>
              </g>
            );
          })}

          {/* Hover reticle */}
          {hovered && (
            <g>
              <circle
                cx={toSvg(hovered.point).x}
                cy={toSvg(hovered.point).y}
                r="6"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2"
              />
              <circle
                cx={toSvg(hovered.point).x}
                cy={toSvg(hovered.point).y}
                r="2.5"
                fill={hovered.color}
              />
            </g>
          )}
        </g>

        {/* Teepad icon */}
        <rect
          x={origin.x - 10}
          y={origin.y - 3}
          width="20"
          height="10"
          rx="2"
          fill="#475569"
          stroke="#94a3b8"
          strokeWidth="1"
        />
        <text
          x={origin.x}
          y={origin.y + 18}
          textAnchor="middle"
          fill="#94a3b8"
          fontSize="10"
          fontWeight="600"
        >
          TEEPAD
        </text>

        {/* Bottom lateral scale labels */}
        {[-100, 0, 100].map((lat) => (
          <text
            key={lat}
            x={toSvg({ xFt: lat, yFt: 0 }).x}
            y={SVG_HEIGHT - 8}
            textAnchor="middle"
            fill="#64748b"
            fontSize="10"
            fontFamily="monospace"
          >
            {lat === 0 ? "0" : `${lat > 0 ? "+" : ""}${lat}ft`}
          </text>
        ))}
      </svg>
    </div>
  );
}
