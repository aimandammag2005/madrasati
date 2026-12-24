import { cn } from "@/lib/utils";

export function BarChart({
  data,
  height = 180,
  color = "bg-brand-500",
  className,
  valueSuffix = "",
}: {
  data: { label: string; value: number; highlight?: boolean }[];
  height?: number;
  color?: string;
  className?: string;
  valueSuffix?: string;
}) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className={cn("w-full", className)}>
      <div className="flex items-end gap-1.5 sm:gap-3" style={{ height }}>
        {data.map((d) => (
          <div key={d.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
            <span className="text-[10px] font-bold text-slate-400">
              {d.value > 0 ? `${d.value.toLocaleString("en-US")}${valueSuffix}` : ""}
            </span>
            <div className="flex w-full flex-1 items-end justify-center">
              <div
                className={cn(
                  "w-full max-w-[46px] rounded-t-lg transition-all",
                  d.highlight ? "bg-gradient-to-t from-brand-700 to-brand-400" : color
                )}
                style={{ height: `${Math.max((d.value / max) * 100, 2.5)}%` }}
                title={`${d.label}: ${d.value}`}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5 border-t border-slate-100 pt-2 sm:gap-3">
        {data.map((d) => (
          <div key={d.label} className="flex-1 truncate text-center text-[10px] font-semibold text-slate-400 sm:text-[11px]">
            {d.label}
          </div>
        ))}
      </div>
    </div>
  );
}
