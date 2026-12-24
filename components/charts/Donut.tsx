import { cn } from "@/lib/utils";

export function Donut({
  segments,
  centerValue,
  centerLabel,
  size = 160,
  className,
}: {
  segments: { value: number; color: string; label?: string }[];
  centerValue: string;
  centerLabel: string;
  size?: number;
  className?: string;
}) {
  const total = segments.reduce((sum, s) => sum + s.value, 0) || 1;
  let acc = 0;
  const stops = segments
    .map((s) => {
      const start = (acc / total) * 100;
      acc += s.value;
      const end = (acc / total) * 100;
      return `${s.color} ${start}% ${end}%`;
    })
    .join(", ");

  return (
    <div className={cn("flex flex-col items-center gap-4 sm:flex-row sm:items-center", className)}>
      <div
        className="relative shrink-0 rounded-full"
        style={{
          width: size,
          height: size,
          background: segments.length ? `conic-gradient(${stops})` : "#e2e8f0",
        }}
      >
        <div className="absolute inset-[14%] flex flex-col items-center justify-center rounded-full bg-white shadow-inner">
          <span className="text-2xl font-extrabold text-slate-900">{centerValue}</span>
          <span className="mt-0.5 text-[11px] font-semibold text-slate-400">{centerLabel}</span>
        </div>
      </div>
      <div className="w-full space-y-2">
        {segments.map((s) => (
          <div key={s.label ?? s.color} className="flex items-center justify-between gap-3 text-sm">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
              <span className="font-semibold text-slate-600">{s.label}</span>
            </div>
            <span className="font-bold text-slate-800">{s.value.toLocaleString("en-US")}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
