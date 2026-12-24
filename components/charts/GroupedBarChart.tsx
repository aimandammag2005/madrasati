import { cn } from "@/lib/utils";

export function GroupedBarChart({
  data,
  height = 200,
  seriesA,
  seriesB,
  className,
}: {
  data: { label: string; a: number; b: number }[];
  height?: number;
  seriesA: { label: string; color: string };
  seriesB: { label: string; color: string };
  className?: string;
}) {
  const max = Math.max(...data.flatMap((d) => [d.a, d.b]), 1);
  return (
    <div className={cn("w-full", className)}>
      <div className="mb-3 flex items-center gap-5 text-[11px] font-bold text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className={cn("h-2.5 w-2.5 rounded-sm", seriesA.color)} />
          {seriesA.label}
        </span>
        <span className="flex items-center gap-1.5">
          <span className={cn("h-2.5 w-2.5 rounded-sm", seriesB.color)} />
          {seriesB.label}
        </span>
      </div>
      <div className="flex items-end gap-2 sm:gap-4" style={{ height }}>
        {data.map((d) => (
          <div key={d.label} className="flex h-full flex-1 items-end justify-center gap-1">
            <div className="flex h-full w-full max-w-[28px] items-end">
              <div
                className={cn("w-full rounded-t-md", seriesA.color)}
                style={{ height: `${Math.max((d.a / max) * 100, 2)}%` }}
                title={`${d.label}: ${d.a}`}
              />
            </div>
            <div className="flex h-full w-full max-w-[28px] items-end">
              <div
                className={cn("w-full rounded-t-md", seriesB.color)}
                style={{ height: `${Math.max((d.b / max) * 100, 2)}%` }}
                title={`${d.label}: ${d.b}`}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 border-t border-slate-100 pt-2 sm:gap-4">
        {data.map((d) => (
          <div key={d.label} className="flex-1 text-center text-[10px] font-semibold text-slate-400 sm:text-[11px]">
            {d.label}
          </div>
        ))}
      </div>
    </div>
  );
}
