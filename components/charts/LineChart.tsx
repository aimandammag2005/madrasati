import { cn } from "@/lib/utils";

export function LineChart({
  data,
  height = 190,
  className,
  stroke = "#059669",
}: {
  data: { label: string; value: number }[];
  height?: number;
  className?: string;
  stroke?: string;
}) {
  const width = 560;
  const padding = { top: 16, right: 10, bottom: 8, left: 10 };
  const max = Math.max(...data.map((d) => d.value), 1);
  const min = 0;
  const usableW = width - padding.left - padding.right;
  const usableH = height - padding.top - padding.bottom;
  const points = data.map((d, i) => {
    const x = padding.left + (i / Math.max(data.length - 1, 1)) * usableW;
    const y = padding.top + usableH - ((d.value - min) / (max - min || 1)) * usableH;
    return { x, y, ...d };
  });
  const line = points.map((p) => `${p.x},${p.y}`).join(" ");
  const area = `${padding.left},${height - padding.bottom} ${line} ${padding.left + usableW},${height - padding.bottom}`;

  return (
    <div className={cn("w-full", className)}>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="رسم بياني">
        <defs>
          <linearGradient id="line-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0.01" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75, 1].map((r) => (
          <line
            key={r}
            x1={padding.left}
            x2={width - padding.right}
            y1={padding.top + usableH * (1 - r)}
            y2={padding.top + usableH * (1 - r)}
            stroke="#f1f5f9"
            strokeWidth="1"
          />
        ))}
        <polygon points={area} fill="url(#line-area)" />
        <polyline
          points={line}
          fill="none"
          stroke={stroke}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {points.map((p) => (
          <g key={p.label}>
            <circle cx={p.x} cy={p.y} r="4" fill="white" stroke={stroke} strokeWidth="2.5" />
          </g>
        ))}
      </svg>
      <div className="mt-1 flex justify-between gap-2">
        {data.map((d) => (
          <div key={d.label} className="flex-1 text-center text-[10px] font-semibold text-slate-400 sm:text-[11px]">
            {d.label}
          </div>
        ))}
      </div>
    </div>
  );
}
