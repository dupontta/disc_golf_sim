"use client";

interface WindControlsProps {
  windMph: number;
  windAngleDeg: number;
  onWindMphChange: (mph: number) => void;
  onWindAngleChange: (deg: number) => void;
}

export function WindControls({
  windMph,
  windAngleDeg,
  onWindMphChange,
  onWindAngleChange,
}: WindControlsProps) {
  return (
    <div className="rounded-xl bg-slate-900/60 p-4">
      <div className="flex justify-between text-xs">
        <span className="font-medium text-slate-200">Wind Speed</span>
        <span className="font-mono text-slate-100">{windMph} mph</span>
      </div>

      <input
        type="range"
        min={0}
        max={25}
        step={1}
        value={windMph}
        onChange={(e) => onWindMphChange(Number(e.target.value))}
        className="w-full accent-emerald-400"
      />

      <div className="flex justify-between text-xs">
        <span className="font-medium text-slate-200">Wind Angle</span>
        <span className="font-mono text-slate-100">{windAngleDeg}°</span>
      </div>
      
      <input
        type="range"
        min={0}
        max={360}
        step={1}
        value={windAngleDeg}
        onChange={(e) => onWindAngleChange(Number(e.target.value))}
        className="w-full accent-emerald-400"
      />
    </div>
  );
}