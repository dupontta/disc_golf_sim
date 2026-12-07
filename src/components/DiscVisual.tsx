import type { DiscSpec } from "@/lib/flight-sim/types";

interface DiscVisualProps {
  disc: DiscSpec;
  size?: "sm" | "md" | "lg";
  showTopDown?: boolean;
  showRimProfile?: boolean;
}

/**
 * Generates an inline SVG visual for any PDGA disc:
 *  - Top-down disc face colored with its accent color + rim proportional to rimThicknessCm
 *  - Symmetrical side-profile rim cross-section scaled from PDGA diameterCm, rimThicknessCm,
 *    rimDepthCm, and heightCm
 */
export function DiscVisual({
  disc,
  size = "md",
  showTopDown = true,
  showRimProfile = false,
}: DiscVisualProps) {
  const color = disc.accentColor || "#06b6d4";
  const dim = size === "sm" ? 48 : size === "lg" ? 112 : 76;

  // Rim width on top-down circle scales visually from PDGA rimThicknessCm (0.9 - 2.4 cm)
  const rimWidthCm = disc.rimThicknessCm ?? 1.4;
  const rimDepthCm = disc.rimDepthCm ?? 1.2;
  const heightCm = disc.heightCm ?? 1.7;
  const diameterCm = disc.diameterCm ?? 21.2;

  const rimStroke = Math.min(13, Math.max(4, (rimWidthCm - 0.5) * 6.5));

  // Symmetrical side-profile cross-section coordinates (viewBox 0..240 x 0..48)
  // Scale: ~10 px per cm so a 21.2cm disc is ~212px wide and a 2.2cm rim is ~22px on EACH side.
  const pxPerCm = 10;
  const halfWidth = Math.min(108, Math.max(95, (diameterCm * pxPerCm) / 2));
  const cx = 120;
  const leftOuterX = cx - halfWidth;
  const rightOuterX = cx + halfWidth;

  const rimPx = Math.min(28, Math.max(8, rimWidthCm * pxPerCm));
  const leftInnerRimX = leftOuterX + rimPx;
  const rightInnerRimX = rightOuterX - rimPx;

  const baseBottomY = 40;
  const rimDepthPx = Math.min(19, Math.max(10, rimDepthCm * 10.5));
  const innerPlateY = baseBottomY - rimDepthPx;
  const plateThicknessPx = 3.2;
  const shoulderY = innerPlateY - plateThicknessPx;
  const domePx = Math.min(10, Math.max(2, (heightCm - rimDepthCm) * 11));
  const centerDomeY = shoulderY - domePx;

  // Drivers (wider rims) taper into a sharper nose; putters have a rounder blunt nose
  const noseTaper = Math.min(1.0, Math.max(0.25, (rimWidthCm - 0.8) / 1.5));
  const wingTipY = baseBottomY - 3.5 - noseTaper * 4.5;
  const shoulderInset = rimPx * (0.55 + noseTaper * 0.35);

  const crossSectionPath = [
    // Start at left outer nose tip, sweep up over shoulder & dome to right shoulder
    `M ${leftOuterX} ${wingTipY}`,
    `C ${leftOuterX + shoulderInset * 0.35} ${shoulderY}, ${leftOuterX + shoulderInset} ${shoulderY}, ${leftInnerRimX + 4} ${shoulderY}`,
    `Q ${cx} ${centerDomeY}, ${rightInnerRimX - 4} ${shoulderY}`,
    `C ${rightOuterX - shoulderInset} ${shoulderY}, ${rightOuterX - shoulderInset * 0.35} ${shoulderY}, ${rightOuterX} ${wingTipY}`,
    // Right outer nose lip down to bottom of rim, then inward to right inner rim wall
    `C ${rightOuterX + 2} ${baseBottomY - 1}, ${rightOuterX - 2} ${baseBottomY}, ${rightOuterX - 4} ${baseBottomY}`,
    `L ${rightInnerRimX} ${baseBottomY}`,
    `L ${rightInnerRimX} ${innerPlateY}`,
    // Underside of flight plate across to left inner rim wall
    `Q ${cx} ${innerPlateY - domePx * 0.65}, ${leftInnerRimX} ${innerPlateY}`,
    `L ${leftInnerRimX} ${baseBottomY}`,
    `L ${leftOuterX + 4} ${baseBottomY}`,
    `C ${leftOuterX + 2} ${baseBottomY}, ${leftOuterX - 2} ${baseBottomY - 1}, ${leftOuterX} ${wingTipY}`,
    "Z",
  ].join(" ");

  return (
    <div className="flex flex-col items-center gap-2">
      {showTopDown && (
        <svg
          width={dim}
          height={dim}
          viewBox="0 0 100 100"
          className="shrink-0 drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]"
          aria-label={`${disc.manufacturer} ${disc.model} disc preview`}
        >
          <defs>
            <radialGradient id={`grad-${disc.id}-${size}`} cx="38%" cy="32%" r="70%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.28" />
              <stop offset="55%" stopColor={color} stopOpacity="0.95" />
              <stop offset="100%" stopColor="#0f172a" stopOpacity="0.55" />
            </radialGradient>
          </defs>

          {/* Outer disc */}
          <circle cx="50" cy="50" r="46" fill={color} />
          <circle cx="50" cy="50" r="46" fill={`url(#grad-${disc.id}-${size})`} />

          {/* Rim thickness ring */}
          <circle
            cx="50"
            cy="50"
            r={46 - rimStroke / 2}
            fill="none"
            stroke="rgba(15, 23, 42, 0.25)"
            strokeWidth={rimStroke}
          />

          {/* Foil stamp ring */}
          <circle
            cx="50"
            cy="50"
            r="30"
            fill="none"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="1"
            strokeDasharray="3 2"
          />

          {size !== "sm" && (
            <>
              <text
                x="50"
                y="46"
                textAnchor="middle"
                fill="#ffffff"
                fontSize={disc.model.length > 10 ? "8.5" : "10.5"}
                fontWeight="700"
                style={{ letterSpacing: "0.03em" }}
              >
                {disc.model.toUpperCase()}
              </text>
              <text
                x="50"
                y="58"
                textAnchor="middle"
                fill="rgba(255,255,255,0.85)"
                fontSize="6.8"
                fontWeight="600"
              >
                {`${disc.speed} | ${disc.glide} | ${disc.turn} | ${disc.fade}`}
              </text>
            </>
          )}
        </svg>
      )}

      {showRimProfile && (
        <div className="w-full rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2">
          <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400">
            <span>PDGA Rim Cross-Section</span>
            <span>
              {rimWidthCm.toFixed(1)} cm rim • {rimDepthCm.toFixed(1)} cm depth
            </span>
          </div>
          <svg viewBox="0 0 240 48" className="h-11 w-full">
            <path
              d={crossSectionPath}
              fill={color}
              fillOpacity="0.28"
              stroke={color}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Symmetrical rim thickness callout bars under both wings */}
            <line
              x1={leftOuterX}
              y1="44"
              x2={leftInnerRimX}
              y2="44"
              stroke="#94a3b8"
              strokeWidth="1.2"
            />
            <line
              x1={rightInnerRimX}
              y1="44"
              x2={rightOuterX}
              y2="44"
              stroke="#94a3b8"
              strokeWidth="1.2"
            />
          </svg>
        </div>
      )}
    </div>
  );
}
