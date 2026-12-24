import Link from "next/link";
import type { Metadata } from "next";
import {
  ShieldCheck,
  Search,
  Activity,
  Users,
  FileClock,
  History,
  Filter,
  Database,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDateTime, timeAgo } from "@/lib/utils";
import { AUDIT_ACTIONS } from "@/lib/constants";

export const metadata: Metadata = { title: "سجل العمليات" };

const ACTION_STYLES: Record<string, string> = {
  "إنشاء": "bg-emerald-50 text-emerald-700",
  "تعديل": "bg-sky-50 text-sky-700",
  "حذف": "bg-rose-50 text-rose-700",
  "تسجيل دفعة": "bg-brand-50 text-brand-700",
  "نشر": "bg-violet-50 text-violet-700",
  "دخول": "bg-amber-50 text-amber-700",
  "خروج": "bg-slate-100 text-slate-600",
  "إدخال درجات": "bg-indigo-50 text-indigo-700",
  "تحديث": "bg-sky-50 text-sky-700",
};

function actionStyle(action: string) {
  return ACTION_STYLES[action] ?? "bg-slate-100 text-slate-600";
}

export default async function AuditPage({
  searchParams,
}: {
  searchParams: { q?: string; action?: string; entity?: string };
}) {
  const user = await requireSchoolRole("SCHOOL_ADMIN");
  const schoolId = user.schoolId;
  const q = (searchParams.q ?? "").trim();
  const action = (searchParams.action ?? "").trim();
  const entity = (searchParams.entity ?? "").trim();

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekStart = new Date(todayStart.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [logs, totalCount, todayCount, weekCount, entities, actions] = await Promise.all([
    prisma.auditLog.findMany({
      where: {
        schoolId,
        ...(action ? { action } : {}),
        ...(entity ? { entity } : {}),
        ...(q
          ? {
              OR: [
                { userName: { contains: q } },
                { meta: { contains: q } },
                { entity: { contains: q } },
                { action: { contains: q } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    prisma.auditLog.count({ where: { schoolId } }),
    prisma.auditLog.count({ where: { schoolId, createdAt: { gte: todayStart } } }),
    prisma.auditLog.count({ where: { schoolId, createdAt: { gte: weekStart } } }),
    prisma.auditLog.findMany({ where: { schoolId }, distinct: ["entity"], select: { entity: true }, orderBy: { entity: "asc" } }),
    prisma.auditLog.findMany({ where: { schoolId }, distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } }),
  ]);

  const distinctUsers = new Set(logs.map((l) => l.userId).filter(Boolean)).size;
  const isFiltered = Boolean(q || action || entity);

  return (
    <div className="space-y-6">
      <PageHeader
        title="سجل العمليات"
        subtitle="تتبع جميع الأنشطة الحساسة داخل المدرسة لأغراض الأمان والمساءلة والتدقيق"
        badge={
          <span className="badge bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            سجل غير قابل للتعديل
          </span>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="إجمالي العمليات" value={totalCount.toLocaleString("en-US")} hint="عملية مسجلة للمدرسة" icon={<Activity className="h-5 w-5" />} tone="brand" />
        <StatCard title="عمليات اليوم" value={todayCount.toLocaleString("en-US")} hint={formatDateTime(todayStart)} icon={<FileClock className="h-5 w-5" />} tone="sky" />
        <StatCard title="آخر 7 أيام" value={weekCount.toLocaleString("en-US")} hint="نشاط أسبوعي" icon={<History className="h-5 w-5" />} tone="violet" />
        <StatCard title="المستخدمون النشطون" value={distinctUsers.toLocaleString("en-US")} hint="في السجلات المعروضة" icon={<Users className="h-5 w-5" />} tone="amber" />
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 p-4 sm:p-5">
          <form method="GET" className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="ابحث باسم المستخدم أو التفاصيل أو الكيان..."
                className="input pr-10"
              />
            </div>
            <select name="action" defaultValue={action} className="input lg:w-44">
              <option value="">جميع الإجراءات</option>
              {actions.map((a) => (
                <option key={a.action} value={a.action}>{a.action}</option>
              ))}
            </select>
            <select name="entity" defaultValue={entity} className="input lg:w-48">
              <option value="">جميع الكيانات</option>
              {entities.map((e) => (
                <option key={e.entity} value={e.entity}>{e.entity}</option>
              ))}
            </select>
            <button type="submit" className="btn-primary shrink-0">
              <Filter className="h-4 w-4" />
              تصفية
            </button>
            {isFiltered && <Link href="/audit" className="btn-ghost shrink-0">مسح</Link>}
          </form>
        </div>

        {logs.length === 0 ? (
          <EmptyState
            icon={<Database className="h-7 w-7" />}
            title={isFiltered ? "لا توجد عمليات مطابقة" : "السجل فارغ"}
            description={
              isFiltered
                ? "جرّب تغيير معايير التصفية أو البحث."
                : "ستظهر هنا العمليات التي يقوم بها مستخدمو المدرسة مثل الإضافة والتعديل والحذف وتسجيل الدفعات."
            }
          />
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>التوقيت</th>
                  <th>المستخدم</th>
                  <th>الإجراء</th>
                  <th>الكيان</th>
                  <th>التفاصيل</th>
                  <th>الوقت النسبي</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log, idx) => (
                  <tr key={log.id}>
                    <td className="text-xs text-slate-400">{idx + 1}</td>
                    <td className="whitespace-nowrap text-[11px] font-semibold text-slate-500" dir="ltr">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="text-xs font-bold text-slate-700">{log.userName ?? "النظام"}</td>
                    <td>
                      <span className={`badge ${actionStyle(log.action)}`}>{log.action}</span>
                    </td>
                    <td className="text-xs font-semibold text-slate-600">{log.entity}</td>
                    <td className="max-w-[300px] whitespace-normal text-[11px] leading-relaxed text-slate-500">
                      {log.meta ?? "—"}
                    </td>
                    <td className="whitespace-nowrap text-[11px] text-slate-400">{timeAgo(log.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-slate-50 px-5 py-4 ring-1 ring-slate-200/70">
        <p className="text-[11px] leading-relaxed text-slate-500">
          <strong className="text-slate-700">سياسة التدقيق:</strong> يُسجل النظام تلقائياً كل عملية إنشاء أو تعديل أو حذف أو تسجيل دفعة أو نشر نتيجة مع اسم المستخدم والتوقيت والكيان المتأثر. السجلات المعروضة هنا تخص مدرستك فقط ({user.schoolName}) ولا يمكن لأي مدرسة أخرى الاطلاع عليها. الإجراءات المعتمدة: {AUDIT_ACTIONS.join("، ")}.
        </p>
      </div>
    </div>
  );
}
