import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tones: Record<string, { icon: string; bar: string }> = {
  brand: { icon: "bg-brand-50 text-brand-600", bar: "bg-brand-500" },
  sky: { icon: "bg-sky-50 text-sky-600", bar: "bg-sky-500" },
  violet: { icon: "bg-violet-50 text-violet-600", bar: "bg-violet-500" },
  amber: { icon: "bg-amber-50 text-amber-600", bar: "bg-amber-500" },
  rose: { icon: "bg-rose-50 text-rose-600", bar: "bg-rose-500" },
  navy: { icon: "bg-slate-100 text-slate-700", bar: "bg-slate-700" },
};

export function StatCard({
  title,
  value,
  hint,
  icon,
  tone = "brand",
  trend,
  className,
}: {
  title: string;
  value: ReactNode;
  hint?: string;
  icon: ReactNode;
  tone?: keyof typeof tones;
  trend?: { value: string; positive?: boolean };
  className?: string;
}) {
  const t = tones[tone] ?? tones.brand;
  return (
    <div className={cn("card card-pad relative overflow-hidden", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">{value}</p>
          {hint && <p className="mt-1.5 text-xs text-slate-400">{hint}</p>}
          {trend && (
            <span
              className={cn(
                "mt-2 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold",
                trend.positive === false
                  ? "bg-rose-50 text-rose-600"
                  : "bg-emerald-50 text-emerald-600"
              )}
            >
              {trend.value}
            </span>
          )}
        </div>
        <div className={cn("stat-icon", t.icon)}>{icon}</div>
      </div>
      <div className={cn("absolute bottom-0 right-0 h-1 w-16 rounded-tl-full opacity-70", t.bar)} />
    </div>
  );
}
