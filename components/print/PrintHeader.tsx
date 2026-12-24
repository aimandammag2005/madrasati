import { LogoMark } from "@/components/brand/Logo";
import { formatDate } from "@/lib/utils";

export function PrintHeader({
  schoolName,
  title,
  subtitle,
  meta,
}: {
  schoolName?: string | null;
  title: string;
  subtitle?: string;
  meta?: string;
}) {
  return (
    <div className="mb-6 hidden items-center justify-between border-b-2 border-slate-800 pb-4 print:flex">
      <div className="flex items-center gap-3">
        <LogoMark className="h-12 w-12" />
        <div>
          <p className="text-lg font-black text-slate-900">{schoolName ?? "مدرستي الذكية"}</p>
          <p className="text-xs font-semibold text-slate-500">نظام مدرستي الذكية لإدارة المدارس</p>
        </div>
      </div>
      <div className="text-left">
        <p className="text-base font-extrabold text-slate-900">{title}</p>
        {subtitle && <p className="text-xs font-semibold text-slate-500">{subtitle}</p>}
        <p className="mt-0.5 text-[11px] text-slate-400">
          {meta ? `${meta} · ` : ""}تاريخ الطباعة: {formatDate(new Date())}
        </p>
      </div>
    </div>
  );
}
