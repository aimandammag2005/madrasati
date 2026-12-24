import Link from "next/link";
import type { Metadata } from "next";
import {
  FileBarChart,
  Building2,
  Users,
  GraduationCap,
  Wallet,
  TrendingUp,
  Printer,
  Download,
  ArrowLeft,
  PieChart,
  CalendarDays,
  CheckCircle2,
  Clock,
  Ban,
  Award,
  FileSpreadsheet,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePlatformAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { Avatar } from "@/components/ui/Avatar";
import { PrintButton } from "@/components/print/PrintButton";
import { PrintHeader } from "@/components/print/PrintHeader";
import { LineChart } from "@/components/charts/LineChart";
import { Donut } from "@/components/charts/Donut";
import { ProgressBar } from "@/components/charts/ProgressBar";
import { formatDate, formatMoney, compactNumber, percent } from "@/lib/utils";
import { PLANS, PLAN_MAP, SCHOOL_STATUS } from "@/lib/constants";

export const metadata: Metadata = { title: "تقارير المنصة" };

const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

export default async function PlatformReportsPage() {
  const user = await requirePlatformAdmin();
  const now = new Date();
  const yearStart = new Date(now.getFullYear(), 0, 1);
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const [schools, payments, yearAgg, monthSchools] = await Promise.all([
    prisma.school.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { students: true, teachers: true, users: true, classes: true } },
        users: { where: { role: "SCHOOL_ADMIN" }, select: { name: true, email: true }, take: 1 },
      },
    }),
    prisma.subscriptionPayment.findMany({
      orderBy: { paidAt: "desc" },
      include: { school: { select: { name: true } } },
    }),
    prisma.subscriptionPayment.aggregate({ where: { paidAt: { gte: yearStart } }, _sum: { amount: true }, _count: { _all: true } }),
    prisma.school.groupBy({ by: ["createdAt"], _count: { _all: true } }),
  ]);

  const active = schools.filter((s) => s.status === "ACTIVE");
  const pending = schools.filter((s) => s.status === "PENDING");
  const suspended = schools.filter((s) => s.status === "SUSPENDED");
  const totalStudents = schools.reduce((s, x) => s + x._count.students, 0);
  const totalTeachers = schools.reduce((s, x) => s + x._count.teachers, 0);
  const totalUsers = schools.reduce((s, x) => s + x._count.users, 0);
  const totalRevenue = payments.reduce((s, p) => s + p.amount, 0);
  const yearRevenue = yearAgg._sum.amount ?? 0;
  const expectedAnnual = active.reduce((s, x) => s + (PLAN_MAP[x.plan]?.price ?? 0), 0);
  const collectionRate = percent(totalRevenue, Math.max(expectedAnnual, totalRevenue));

  const bySchoolRevenue = new Map<string, number>();
  for (const p of payments) bySchoolRevenue.set(p.schoolId, (bySchoolRevenue.get(p.schoolId) ?? 0) + p.amount);
  const paymentCountBySchool = new Map<string, number>();
  for (const p of payments) paymentCountBySchool.set(p.schoolId, (paymentCountBySchool.get(p.schoolId) ?? 0) + 1);

  const monthly = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    return {
      label: MONTHS[d.getMonth()],
      value: payments
        .filter((p) => {
          const pd = new Date(p.paidAt);
          return pd.getFullYear() === d.getFullYear() && pd.getMonth() === d.getMonth();
        })
        .reduce((s, p) => s + p.amount, 0),
    };
  });

  const planStats = PLANS.map((p, idx) => ({
    ...p,
    count: schools.filter((s) => s.plan === p.code).length,
    active: active.filter((s) => s.plan === p.code).length,
    revenue: payments.filter((x) => x.plan === p.code).reduce((s, x) => s + x.amount, 0),
    color: ["#38bdf8", "#10b981", "#a78bfa"][idx],
  }));

  const topSchools = [...schools]
    .sort((a, b) => b._count.students - a._count.students)
    .slice(0, 8);

  const maxStudents = Math.max(...schools.map((s) => s._count.students), 1);

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          title="تقارير المنصة"
          subtitle="تقرير شامل عن أداء المنصة: المدارس، المستخدمون، الاشتراكات والإيرادات"
          actions={
            <>
              <a href="/api/export?type=platform_schools" className="btn-secondary">
                <FileSpreadsheet className="h-4 w-4" />
                تصدير المدارس Excel
              </a>
              <a href="/api/export?type=platform_revenue" className="btn-secondary">
                <Download className="h-4 w-4" />
                تصدير الإيرادات Excel
              </a>
              <PrintButton label="طباعة التقرير / PDF" />
            </>
          }
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 no-print">
        <StatCard title="المدارس المشتركة" value={schools.length.toLocaleString("en-US")} hint={`${active.length} نشطة · ${pending.length} معلقة · ${suspended.length} موقوفة`} icon={<Building2 className="h-5 w-5" />} tone="brand" />
        <StatCard title="إجمالي الطلاب" value={totalStudents.toLocaleString("en-US")} hint={`${totalTeachers} معلماً · ${totalUsers} مستخدماً`} icon={<Users className="h-5 w-5" />} tone="sky" />
        <StatCard title="إيرادات المنصة الكلية" value={formatMoney(totalRevenue)} hint={`${payments.length} دفعة اشتراك`} icon={<Wallet className="h-5 w-5" />} tone="violet" />
        <StatCard title="إيرادات العام الحالي" value={formatMoney(yearRevenue)} hint={`${yearAgg._count._all} دفعة في ${now.getFullYear()}`} icon={<TrendingUp className="h-5 w-5" />} tone="amber" />
      </div>

      <div className="grid gap-6 xl:grid-cols-3 no-print">
        <div className="card card-pad xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="section-title">تطور الإيرادات الشهرية</h2>
              <p className="muted mt-0.5">آخر 6 أشهر — إجمالي {formatMoney(monthly.reduce((s, m) => s + m.value, 0))}</p>
            </div>
            <span className="badge bg-brand-50 text-brand-700">
              <CalendarDays className="h-3 w-3" />
              {now.getFullYear()}
            </span>
          </div>
          <LineChart data={monthly} height={200} />
        </div>

        <div className="card card-pad">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <PieChart className="h-4 w-4" />
            </span>
            <div>
              <h2 className="section-title">المدارس حسب الباقة</h2>
              <p className="muted mt-0.5">{schools.length} مدرسة</p>
            </div>
          </div>
          <Donut
            segments={planStats.map((p) => ({ label: `${p.name} (${p.count})`, value: p.count, color: p.color }))}
            centerValue={active.length.toLocaleString("en-US")}
            centerLabel="مدرسة نشطة"
            size={150}
          />
          <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-[11px]">
            {planStats.map((p) => (
              <div key={p.code} className="flex items-center justify-between">
                <span className="font-semibold text-slate-500">{p.name}</span>
                <span className="font-extrabold text-slate-700">{formatMoney(p.revenue)} <span className="font-semibold text-slate-400">({p.active} نشطة)</span></span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card card-pad print-area">
        <PrintHeader
          schoolName="منصة مدرستي الذكية"
          title="تقرير المنصة الشامل"
          subtitle="المدارس والاشتراكات والإيرادات"
          meta={`${formatDate(now)} · ${user.name}`}
        />

        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="section-title">الملخص التنفيذي</h2>
            <p className="muted mt-0.5">أهم مؤشرات المنصة حتى تاريخ {formatDate(now)}</p>
          </div>
          <span className="badge bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-3 w-3" />
            تقرير محدّث
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "إجمالي المدارس", value: schools.length.toLocaleString("en-US") },
            { label: "مدارس نشطة", value: active.length.toLocaleString("en-US") },
            { label: "طلبات معلقة", value: pending.length.toLocaleString("en-US") },
            { label: "إجمالي الطلاب", value: totalStudents.toLocaleString("en-US") },
            { label: "إجمالي المعلمين", value: totalTeachers.toLocaleString("en-US") },
            { label: "إجمالي الإيرادات", value: formatMoney(totalRevenue) },
          ].map((k) => (
            <div key={k.label} className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-3">
              <p className="text-[10px] font-bold text-slate-400">{k.label}</p>
              <p className="mt-1 text-base font-black text-slate-900">{k.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-800">أداء الباقات</h3>
            <span className="text-[11px] font-semibold text-slate-400">قيمة العقود السنوية النشطة: {formatMoney(expectedAnnual)}</span>
          </div>
          <div className="table-scroll rounded-xl border border-slate-100">
            <table className="data-table">
              <thead>
                <tr>
                  <th>الباقة</th>
                  <th>السعر السنوي</th>
                  <th>المدارس</th>
                  <th>النشطة</th>
                  <th>الإيراد المحصل</th>
                  <th>نسبة الإيراد</th>
                  <th>العقود السنوية النشطة</th>
                </tr>
              </thead>
              <tbody>
                {planStats.map((p) => (
                  <tr key={p.code}>
                    <td className="text-xs font-extrabold text-slate-800">{p.name}</td>
                    <td className="text-xs font-semibold text-slate-600">{formatMoney(p.price)} / {p.period}</td>
                    <td className="text-xs text-slate-600">{p.count}</td>
                    <td className="text-xs font-bold text-emerald-600">{p.active}</td>
                    <td className="text-xs font-extrabold text-slate-800">{formatMoney(p.revenue)}</td>
                    <td className="w-40">
                      <ProgressBar value={percent(p.revenue, Math.max(totalRevenue, 1))} color={p.code === "PRO" ? "bg-brand-500" : p.code === "ENTERPRISE" ? "bg-violet-500" : "bg-sky-500"} />
                      <p className="mt-1 text-[10px] font-semibold text-slate-400">{percent(p.revenue, Math.max(totalRevenue, 1))}%</p>
                    </td>
                    <td className="text-xs font-bold text-slate-700">{formatMoney(p.active * p.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-800">تفاصيل المدارس المشتركة</h3>
            <span className="text-[11px] font-semibold text-slate-400">{schools.length} مدرسة · نسبة تحصيل العقود {collectionRate}%</span>
          </div>
          <div className="table-scroll rounded-xl border border-slate-100">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>المدرسة</th>
                  <th>المدينة</th>
                  <th>الباقة</th>
                  <th>الحالة</th>
                  <th>الطلاب</th>
                  <th>المعلمون</th>
                  <th>نهاية الاشتراك</th>
                  <th>الإيراد المحصل</th>
                </tr>
              </thead>
              <tbody>
                {schools.map((s, idx) => {
                  const st = SCHOOL_STATUS[s.status] ?? SCHOOL_STATUS.PENDING;
                  return (
                    <tr key={s.id}>
                      <td className="text-xs text-slate-400">{idx + 1}</td>
                      <td className="text-xs font-extrabold text-slate-800">{s.name}</td>
                      <td className="text-xs text-slate-500">{s.city}</td>
                      <td className="text-xs text-slate-600">{PLAN_MAP[s.plan]?.name ?? s.plan}</td>
                      <td>
                        <span className={`badge ${st.classes}`}>{st.label}</span>
                      </td>
                      <td className="text-xs font-bold text-slate-700">{s._count.students}</td>
                      <td className="text-xs text-slate-600">{s._count.teachers}</td>
                      <td className="text-xs text-slate-500">{s.subscriptionEnd ? formatDate(s.subscriptionEnd) : "—"}</td>
                      <td className="text-xs font-extrabold text-emerald-700">{formatMoney(bySchoolRevenue.get(s.id) ?? 0)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-8 hidden grid-cols-2 gap-10 pt-6 text-center text-xs font-bold text-slate-500 print:grid">
          <div>
            <div className="mx-auto mb-2 h-px w-44 bg-slate-300" />
            إدارة المنصة
          </div>
          <div>
            <div className="mx-auto mb-2 h-px w-44 bg-slate-300" />
            المدير التنفيذي
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-3 no-print">
        <div className="card card-pad xl:col-span-2">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <Award className="h-4 w-4" />
            </span>
            <div>
              <h2 className="section-title">أكبر المدارس بعدد الطلاب</h2>
              <p className="muted mt-0.5">أعلى 8 مدارس</p>
            </div>
          </div>
          <div className="space-y-3.5">
            {topSchools.map((s, idx) => (
              <div key={s.id} className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[11px] font-black text-slate-600">{idx + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <Link href={`/platform/schools/${s.id}`} className="truncate text-xs font-extrabold text-slate-700 hover:text-brand-600">
                      {s.name}
                      <span className="mr-1.5 font-semibold text-slate-400">· {s.city}</span>
                    </Link>
                    <span className="shrink-0 text-[11px] font-extrabold text-slate-700">{s._count.students.toLocaleString("en-US")} طالب</span>
                  </div>
                  <ProgressBar value={(s._count.students / maxStudents) * 100} color={s.status === "ACTIVE" ? "bg-brand-500" : "bg-slate-300"} height="h-1.5" />
                </div>
                <span className={`badge shrink-0 ${(SCHOOL_STATUS[s.status] ?? SCHOOL_STATUS.PENDING).classes}`}>
                  {(SCHOOL_STATUS[s.status] ?? SCHOOL_STATUS.PENDING).label}
                </span>
              </div>
            ))}
            {topSchools.length === 0 && <p className="py-6 text-center text-xs text-slate-400">لا توجد مدارس.</p>}
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="section-title">أحدث دفعات الاشتراك</h2>
            <p className="muted mt-0.5">آخر 6 دفعات مسجلة</p>
          </div>
          <div className="divide-y divide-slate-100">
            {payments.slice(0, 6).map((p) => (
              <div key={p.id} className="flex items-center gap-3 px-5 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <Wallet className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-slate-700">{p.school.name}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">{PLAN_MAP[p.plan]?.name ?? p.plan} · {formatDate(p.paidAt)}</p>
                </div>
                <p className="shrink-0 text-xs font-black text-emerald-700">{formatMoney(p.amount)}</p>
              </div>
            ))}
            {payments.length === 0 && <p className="px-5 py-8 text-center text-xs text-slate-400">لا توجد دفعات.</p>}
          </div>
          <div className="border-t border-slate-100 p-3">
            <Link href="/platform/subscriptions" className="btn-secondary btn-sm w-full">
              كل الاشتراكات والدفعات
              <ArrowLeft className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      <div className="hidden items-center justify-between text-[10px] text-slate-400 print:flex">
        <span>منصة مدرستي الذكية — تقرير إداري سري خاص بإدارة المنصة</span>
        <span>إجمالي الإيرادات: {formatMoney(totalRevenue)} · المدارس: {schools.length}</span>
      </div>
    </div>
  );
}
