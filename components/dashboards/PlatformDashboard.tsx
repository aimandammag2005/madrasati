import Link from "next/link";
import {
  Building2,
  Users,
  GraduationCap,
  Wallet,
  ArrowLeft,
  Clock,
  Plus,
  FileBarChart,
  CreditCard,
  CheckCircle2,
  TrendingUp,
  School as SchoolIcon,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { BarChart } from "@/components/charts/BarChart";
import { Donut } from "@/components/charts/Donut";
import { formatDate, formatMoney, compactNumber } from "@/lib/utils";
import { PLAN_MAP, SCHOOL_STATUS } from "@/lib/constants";

const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

export async function PlatformDashboard({ user }: { user: SessionUser }) {
  const now = new Date();
  const firstMonth = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const [schools, studentCount, teacherCount, revenueAgg, planGroups, recentPayments, monthlyPayments] = await Promise.all([
    prisma.school.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { students: true } },
        users: { where: { role: "SCHOOL_ADMIN" }, select: { name: true, email: true }, take: 1 },
      },
    }),
    prisma.student.count(),
    prisma.teacher.count(),
    prisma.subscriptionPayment.aggregate({ _sum: { amount: true } }),
    prisma.school.groupBy({ by: ["plan"], _count: { _all: true } }),
    prisma.subscriptionPayment.findMany({
      where: { paidAt: { gte: firstMonth } },
      orderBy: { paidAt: "desc" },
      include: { school: { select: { name: true } } },
      take: 5,
    }),
    prisma.subscriptionPayment.findMany({
      where: { paidAt: { gte: firstMonth } },
      select: { paidAt: true, amount: true },
    }),
  ]);

  const activeCount = schools.filter((s) => s.status === "ACTIVE").length;
  const pending = schools.filter((s) => s.status === "PENDING");
  const totalRevenue = revenueAgg._sum.amount ?? 0;

  const monthlyRevenue = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const value = monthlyPayments
      .filter((p) => new Date(p.paidAt).getFullYear() === d.getFullYear() && new Date(p.paidAt).getMonth() === d.getMonth())
      .reduce((sum, p) => sum + p.amount, 0);
    return { label: MONTHS[d.getMonth()], value };
  });

  const planSegments = ["PRO", "ENTERPRISE", "BASIC"].map((code) => ({
    label: PLAN_MAP[code]?.name ?? code,
    value: planGroups.find((g) => g.plan === code)?._count._all ?? 0,
    color: code === "PRO" ? "#10b981" : code === "ENTERPRISE" ? "#a78bfa" : "#38bdf8",
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={`أهلاً، ${user.name.split(" ")[0]}`}
        subtitle="نظرة عامة على المدارس المشتركة والاشتراكات والإيرادات"
        actions={
          <>
            <Link href="/platform/reports" className="btn-secondary">
              <FileBarChart className="h-4 w-4" />
              تقارير المنصة
            </Link>
            <Link href="/platform/schools" className="btn-primary">
              <Building2 className="h-4 w-4" />
              إدارة المدارس
            </Link>
          </>
        }
      />

      {pending.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Clock className="h-4.5 w-4.5" />
            </span>
            <div>
              <p className="text-sm font-extrabold text-amber-900">
                {pending.length === 1 ? "يوجد طلب تسجيل مدرسة بانتظار المراجعة" : `${pending.length} مدارس بانتظار المراجعة`}
              </p>
              <p className="mt-0.5 text-xs text-amber-700">
                {pending.map((p) => p.name).join(" · ")} — راجع الطلبات وفعّل الاشتراكات.
              </p>
            </div>
          </div>
          <Link href="/platform/schools?status=PENDING" className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-amber-600">
            مراجعة الطلبات
            <ArrowLeft className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="المدارس المشتركة"
          value={schools.length.toLocaleString("en-US")}
          hint={`${activeCount} مدرسة نشطة · ${pending.length} بانتظار الموافقة`}
          icon={<Building2 className="h-5 w-5" />}
          tone="brand"
          trend={{ value: "منصة متعددة المدارس" }}
        />
        <StatCard
          title="إجمالي الطلاب"
          value={studentCount.toLocaleString("en-US")}
          hint="عبر جميع المدارس المشتركة"
          icon={<Users className="h-5 w-5" />}
          tone="sky"
        />
        <StatCard
          title="إجمالي المعلمين"
          value={teacherCount.toLocaleString("en-US")}
          hint="معلمون مسجلون في المنصة"
          icon={<GraduationCap className="h-5 w-5" />}
          tone="violet"
        />
        <StatCard
          title="إيرادات الاشتراكات"
          value={`${compactNumber(totalRevenue)} ر.س`}
          hint="إجمالي المدفوعات المسجلة"
          icon={<Wallet className="h-5 w-5" />}
          tone="amber"
          trend={{ value: "اشتراكات شهرية وسنوية" }}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card card-pad xl:col-span-2">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="section-title">إيرادات الاشتراكات</h2>
              <p className="muted mt-0.5">آخر 6 أشهر</p>
            </div>
            <span className="badge bg-brand-50 text-brand-700">
              <TrendingUp className="h-3 w-3" />
              {formatMoney(monthlyRevenue.reduce((s, m) => s + m.value, 0))}
            </span>
          </div>
          <BarChart data={monthlyRevenue} height={200} valueSuffix=" ر.س" color="bg-brand-500" />
        </div>

        <div className="card card-pad">
          <h2 className="section-title">توزيع الباقات</h2>
          <p className="muted mt-0.5">حسب عدد المدارس</p>
          <Donut
            className="mt-6"
            segments={planSegments}
            centerValue={schools.length.toLocaleString("en-US")}
            centerLabel="مدرسة"
            size={148}
          />
          <div className="mt-5 rounded-xl bg-slate-50 px-4 py-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-500">متوسط الإيراد للمدرسة</span>
              <span className="font-extrabold text-slate-800">
                {formatMoney(schools.length ? Math.round(totalRevenue / schools.length) : 0)}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card overflow-hidden xl:col-span-2">
          <div className="flex items-center justify-between px-5 pt-5">
            <div>
              <h2 className="section-title">أحدث المدارس</h2>
              <p className="muted mt-0.5">حالة الاشتراك وعدد الطلاب</p>
            </div>
            <Link href="/platform/schools" className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:underline">
              عرض الكل
              <ArrowLeft className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="table-scroll mt-4">
            <table className="data-table">
              <thead>
                <tr>
                  <th>المدرسة</th>
                  <th>المدينة</th>
                  <th>الباقة</th>
                  <th>الطلاب</th>
                  <th>الحالة</th>
                  <th>انتهاء الاشتراك</th>
                </tr>
              </thead>
              <tbody>
                {schools.slice(0, 6).map((s) => {
                  const status = SCHOOL_STATUS[s.status] ?? SCHOOL_STATUS.PENDING;
                  return (
                    <tr key={s.id}>
                      <td>
                        <Link href={`/platform/schools/${s.id}`} className="flex items-center gap-2.5 group">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                            <SchoolIcon className="h-4 w-4" />
                          </span>
                          <div>
                            <p className="text-xs font-bold text-slate-700 group-hover:text-brand-600">{s.name}</p>
                            <p className="text-[10px] text-slate-400">{s.users[0]?.name ?? "—"}</p>
                          </div>
                        </Link>
                      </td>
                      <td className="text-xs text-slate-500">{s.city}</td>
                      <td>
                        <span className="badge bg-slate-100 text-slate-600">{PLAN_MAP[s.plan]?.name.replace("الباقة ", "") ?? s.plan}</span>
                      </td>
                      <td className="text-xs font-bold text-slate-700">{s._count.students}</td>
                      <td>
                        <span className={`badge ${status.classes}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
                          {status.label}
                        </span>
                      </td>
                      <td className="text-xs text-slate-500">{formatDate(s.subscriptionEnd)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-5">
          <div className="card card-pad">
            <h2 className="section-title">إجراءات سريعة</h2>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {[
                { href: "/platform/schools", icon: Building2, label: "المدارس" },
                { href: "/platform/subscriptions", icon: CreditCard, label: "الاشتراكات" },
                { href: "/platform/reports", icon: FileBarChart, label: "التقارير" },
                { href: "/register-school", icon: Plus, label: "مدرسة جديدة" },
              ].map((a) => {
                const Icon = a.icon;
                return (
                  <Link key={a.href} href={a.href} className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-3.5 text-center transition hover:border-brand-300 hover:bg-brand-50/40">
                    <Icon className="h-4.5 w-4.5 text-brand-600" />
                    <span className="text-[11px] font-bold text-slate-600">{a.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="card card-pad">
            <div className="flex items-center justify-between">
              <h2 className="section-title">أحدث الاشتراكات</h2>
              <Link href="/platform/subscriptions" className="text-[11px] font-bold text-brand-600 hover:underline">الكل</Link>
            </div>
            <div className="mt-4 space-y-3">
              {recentPayments.length === 0 && <p className="muted">لا توجد مدفوعات حديثة.</p>}
              {recentPayments.map((p) => (
                <div key={p.id} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-slate-700">{p.school.name}</p>
                    <p className="text-[10px] text-slate-400">{formatDate(p.paidAt)} · {p.period}</p>
                  </div>
                  <span className="shrink-0 text-xs font-extrabold text-emerald-600">{formatMoney(p.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
