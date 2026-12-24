import Link from "next/link";
import type { Metadata } from "next";
import {
  CreditCard,
  Wallet,
  TrendingUp,
  Building2,
  CalendarDays,
  Download,
  Search,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Ban,
  AlertTriangle,
  PieChart,
  RefreshCcw,
  ReceiptText,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePlatformAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Donut } from "@/components/charts/Donut";
import { BarChart } from "@/components/charts/BarChart";
import { ProgressBar } from "@/components/charts/ProgressBar";
import { formatDate, formatMoney, compactNumber, percent } from "@/lib/utils";
import { PLANS, PLAN_MAP, SCHOOL_STATUS } from "@/lib/constants";

export const metadata: Metadata = { title: "الاشتراكات والإيرادات" };

const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const DAY = 24 * 60 * 60 * 1000;

export default async function PlatformSubscriptionsPage({
  searchParams,
}: {
  searchParams: { q?: string; plan?: string };
}) {
  await requirePlatformAdmin();
  const q = (searchParams.q ?? "").trim();
  const plan = searchParams.plan && PLAN_MAP[searchParams.plan] ? searchParams.plan : "";

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const [schools, payments, allPayments, monthAgg, recentMonthly] = await Promise.all([
    prisma.school.findMany({
      orderBy: [{ createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        city: true,
        status: true,
        plan: true,
        subscriptionStart: true,
        subscriptionEnd: true,
        maxStudents: true,
        createdAt: true,
        _count: { select: { students: true } },
      },
    }),
    prisma.subscriptionPayment.findMany({
      where: {
        ...(plan ? { plan } : {}),
        ...(q ? { school: { name: { contains: q } } } : {}),
      },
      orderBy: { paidAt: "desc" },
      include: { school: { select: { id: true, name: true, city: true, status: true } } },
      take: 150,
    }),
    prisma.subscriptionPayment.findMany({
      select: { amount: true, paidAt: true, plan: true, schoolId: true },
    }),
    prisma.subscriptionPayment.aggregate({
      where: { paidAt: { gte: monthStart } },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.subscriptionPayment.findMany({
      where: { paidAt: { gte: sixMonthsAgo } },
      select: { paidAt: true, amount: true },
    }),
  ]);

  const totalRevenue = allPayments.reduce((s, p) => s + p.amount, 0);
  const monthRevenue = monthAgg._sum.amount ?? 0;
  const activeSchools = schools.filter((s) => s.status === "ACTIVE");
  const annualContractValue = activeSchools.reduce((s, sc) => s + (PLAN_MAP[sc.plan]?.price ?? 0), 0);
  const avgContract = activeSchools.length ? Math.round(annualContractValue / activeSchools.length) : 0;
  const expiringSoon = activeSchools.filter((s) => {
    if (!s.subscriptionEnd) return false;
    const dl = Math.ceil((new Date(s.subscriptionEnd).getTime() - now.getTime()) / DAY);
    return dl <= 30;
  });
  const expired = activeSchools.filter((s) => s.subscriptionEnd && new Date(s.subscriptionEnd) < now);

  const paidBySchool = new Map<string, number>();
  for (const p of allPayments) paidBySchool.set(p.schoolId, (paidBySchool.get(p.schoolId) ?? 0) + p.amount);

  const planStats = PLANS.map((p, idx) => {
    const items = schools.filter((s) => s.plan === p.code);
    const active = items.filter((s) => s.status === "ACTIVE");
    const revenue = allPayments.filter((x) => x.plan === p.code).reduce((s, x) => s + x.amount, 0);
    const expected = active.length * p.price;
    return {
      ...p,
      count: items.length,
      active: active.length,
      revenue,
      expected,
      color: ["#38bdf8", "#10b981", "#a78bfa"][idx],
      barColor: ["bg-sky-500", "bg-brand-500", "bg-violet-500"][idx],
    };
  });

  const monthly = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    return {
      label: MONTHS[d.getMonth()],
      value: recentMonthly
        .filter((p) => new Date(p.paidAt).getFullYear() === d.getFullYear() && new Date(p.paidAt).getMonth() === d.getMonth())
        .reduce((s, p) => s + p.amount, 0) / 1000,
    };
  });

  const donutSegments = planStats.map((p) => ({ label: `${p.name} (${p.count})`, value: p.count, color: p.color }));
  const isFiltered = Boolean(q || plan);
  const statusIcon = (status: string) => {
    if (status === "ACTIVE") return <CheckCircle2 className="h-3 w-3" />;
    if (status === "SUSPENDED") return <Ban className="h-3 w-3" />;
    return <Clock className="h-3 w-3" />;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="الاشتراكات والإيرادات"
        subtitle="متابعة إيرادات المنصة، توزيع الباقات، واشتراكات المدارس وتواريخ التجديد"
        actions={
          <>
            <Link href="/platform/schools?status=PENDING" className="btn-secondary">
              <Clock className="h-4 w-4" />
              الطلبات المعلقة
            </Link>
            <a href="/api/export?type=platform_revenue" className="btn-primary">
              <Download className="h-4 w-4" />
              تصدير الإيرادات Excel
            </a>
          </>
        }
      />

      {(expiringSoon.length > 0 || expired.length > 0) && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <AlertTriangle className="h-4.5 w-4.5" />
            </span>
            <div>
              <p className="text-sm font-extrabold text-amber-900">
                {expired.length > 0 ? `${expired.length} اشتراك منتهٍ` : ""}{expired.length > 0 && expiringSoon.length > expired.length ? " · " : ""}
                {expiringSoon.length - expired.length > 0 ? `${expiringSoon.length - expired.length} اشتراك ينتهي خلال 30 يوماً` : ""}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-amber-700">
                {expiringSoon.slice(0, 4).map((s) => s.name).join(" · ")}
                {expiringSoon.length > 4 ? ` و${expiringSoon.length - 4} أخرى` : ""}
              </p>
            </div>
          </div>
          <Link href="/platform/schools" className="btn-secondary btn-sm shrink-0 !border-amber-200 !bg-white">
            إدارة المدارس
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="إجمالي الإيرادات المحصلة" value={formatMoney(totalRevenue)} hint={`${allPayments.length} دفعة اشتراك`} icon={<Wallet className="h-5 w-5" />} tone="brand" />
        <StatCard title="قيمة العقود السنوية" value={formatMoney(annualContractValue)} hint={`${activeSchools.length} مدرسة نشطة`} icon={<TrendingUp className="h-5 w-5" />} tone="sky" />
        <StatCard title="إيرادات الشهر الحالي" value={formatMoney(monthRevenue)} hint={`${monthAgg._count._all} دفعة هذا الشهر`} icon={<CalendarDays className="h-5 w-5" />} tone="violet" />
        <StatCard title="متوسط قيمة الاشتراك" value={formatMoney(avgContract)} hint="سنوياً لكل مدرسة نشطة" icon={<CreditCard className="h-5 w-5" />} tone="amber" />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card card-pad">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <PieChart className="h-4 w-4" />
            </span>
            <div>
              <h2 className="section-title">توزيع المدارس على الباقات</h2>
              <p className="muted mt-0.5">{schools.length} مدرسة مسجلة</p>
            </div>
          </div>
          <Donut segments={donutSegments} centerValue={schools.length.toLocaleString("en-US")} centerLabel="مدرسة" size={150} />
        </div>

        <div className="card card-pad xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="section-title">الإيرادات الشهرية</h2>
              <p className="muted mt-0.5">آخر 6 أشهر (بالألف ريال)</p>
            </div>
            <span className="badge bg-brand-50 text-brand-700">
              <TrendingUp className="h-3.5 w-3.5" />
              {formatMoney(recentMonthly.reduce((s, p) => s + p.amount, 0))} خلال 6 أشهر
            </span>
          </div>
          <BarChart data={monthly} height={170} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {planStats.map((p) => (
          <div key={p.code} className="card card-pad">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-extrabold text-slate-800">{p.name}</h2>
                  {"popular" in p && p.popular && <span className="badge bg-brand-50 text-[10px] text-brand-700">الأكثر طلباً</span>}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">{p.tagline}</p>
              </div>
              <p className="shrink-0 text-sm font-black text-slate-900">{formatMoney(p.price)}<span className="text-[10px] font-semibold text-slate-400"> / {p.period}</span></p>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-slate-50 px-2 py-2.5">
                <p className="text-lg font-black text-slate-900">{p.count}</p>
                <p className="text-[10px] font-bold text-slate-500">مدرسة</p>
              </div>
              <div className="rounded-xl bg-emerald-50/70 px-2 py-2.5">
                <p className="text-lg font-black text-emerald-700">{p.active}</p>
                <p className="text-[10px] font-bold text-emerald-600">نشطة</p>
              </div>
              <div className="rounded-xl bg-brand-50/70 px-2 py-2.5">
                <p className="text-base font-black text-brand-700">{compactNumber(p.expected)}</p>
                <p className="text-[10px] font-bold text-brand-600">عقود سنوية</p>
              </div>
            </div>
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold text-slate-400">
                <span>الإيراد المحصل من الباقة</span>
                <span className="text-slate-700">{formatMoney(p.revenue)}</span>
              </div>
              <ProgressBar value={percent(p.revenue, Math.max(...planStats.map((x) => x.revenue), 1))} color={p.barColor} />
              <p className="mt-1.5 text-[10px] font-semibold text-slate-400">{percent(p.revenue, Math.max(totalRevenue, 1))}% من إجمالي الإيرادات · {p.count - p.active} غير نشطة</p>
            </div>
          </div>
        ))}
      </div>

      {/* دفعات الاشتراك */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <ReceiptText className="h-5 w-5" />
            </span>
            <div>
              <h2 className="section-title">دفعات الاشتراكات</h2>
              <p className="muted mt-0.5">سجل المدفوعات المستلمة من المدارس</p>
            </div>
          </div>
          <form method="GET" className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input type="search" name="q" defaultValue={q} placeholder="ابحث باسم المدرسة..." className="input pr-10" />
            </div>
            <select name="plan" defaultValue={plan} className="input sm:w-48">
              <option value="">جميع الباقات</option>
              {PLANS.map((p) => (
                <option key={p.code} value={p.code}>{p.name}</option>
              ))}
            </select>
            <button type="submit" className="btn-primary shrink-0">
              <Search className="h-4 w-4" />
              بحث
            </button>
            {isFiltered && <Link href="/platform/subscriptions" className="btn-ghost shrink-0">مسح</Link>}
          </form>
        </div>

        {payments.length === 0 ? (
          <EmptyState
            icon={<CreditCard className="h-7 w-7" />}
            title={isFiltered ? "لا توجد دفعات مطابقة" : "لا توجد دفعات اشتراك بعد"}
            description={isFiltered ? "جرّب تغيير اسم المدرسة أو الباقة." : "ستظهر هنا المدفوعات المسجلة عند تفعيل اشتراكات المدارس أو تجديدها."}
          />
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>المدرسة</th>
                  <th>الباقة</th>
                  <th>الفترة</th>
                  <th>المبلغ</th>
                  <th>تاريخ الدفع</th>
                  <th>ملاحظة</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p, idx) => {
                  const st = SCHOOL_STATUS[p.school.status] ?? SCHOOL_STATUS.PENDING;
                  return (
                    <tr key={p.id}>
                      <td className="text-xs text-slate-400">{idx + 1}</td>
                      <td>
                        <Link href={`/platform/schools/${p.school.id}`} className="text-xs font-extrabold text-slate-800 hover:text-brand-600">
                          {p.school.name}
                        </Link>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {p.school.city} · <span className={st.classes.split(" ").slice(1).join(" ")}>{st.label}</span>
                        </p>
                      </td>
                      <td>
                        <span className="badge bg-violet-50 text-violet-700">{PLAN_MAP[p.plan]?.name ?? p.plan}</span>
                      </td>
                      <td className="text-xs text-slate-500">{p.period}</td>
                      <td className="text-xs font-extrabold text-emerald-600">{formatMoney(p.amount)}</td>
                      <td className="whitespace-nowrap text-xs font-semibold text-slate-600">{formatDate(p.paidAt)}</td>
                      <td className="text-xs text-slate-500">{p.note ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* اشتراكات المدارس */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <Building2 className="h-5 w-5" />
            </span>
            <div>
              <h2 className="section-title">اشتراكات المدارس</h2>
              <p className="muted mt-0.5">حالة كل اشتراك وتاريخ انتهائه والمبلغ المحصل منه</p>
            </div>
          </div>
          <span className="badge bg-slate-100 text-slate-600">{schools.length} مدرسة</span>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>المدرسة</th>
                <th>الباقة</th>
                <th>الحالة</th>
                <th>بداية الاشتراك</th>
                <th>نهاية الاشتراك</th>
                <th>المتبقي</th>
                <th>المحصل</th>
                <th>القيمة السنوية</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {schools.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-xs text-slate-400">لا توجد مدارس مسجلة.</td>
                </tr>
              )}
              {schools.map((s) => {
                const st = SCHOOL_STATUS[s.status] ?? SCHOOL_STATUS.PENDING;
                const p = PLAN_MAP[s.plan];
                const dl = s.subscriptionEnd ? Math.ceil((new Date(s.subscriptionEnd).getTime() - now.getTime()) / DAY) : null;
                return (
                  <tr key={s.id}>
                    <td>
                      <Link href={`/platform/schools/${s.id}`} className="text-xs font-extrabold text-slate-800 hover:text-brand-600">
                        {s.name}
                      </Link>
                      <p className="mt-0.5 text-[10px] text-slate-400">{s.city} · {s._count.students} طالب</p>
                    </td>
                    <td><span className="badge bg-violet-50 text-violet-700">{p?.name ?? s.plan}</span></td>
                    <td>
                      <span className={`badge ${st.classes}`}>
                        {statusIcon(s.status)}
                        {st.label}
                      </span>
                    </td>
                    <td className="text-xs text-slate-500">{s.subscriptionStart ? formatDate(s.subscriptionStart) : "—"}</td>
                    <td className="text-xs text-slate-500">{s.subscriptionEnd ? formatDate(s.subscriptionEnd) : "—"}</td>
                    <td>
                      {dl === null ? (
                        <span className="text-xs text-slate-400">غير محدد</span>
                      ) : (
                        <span className={`text-xs font-bold ${dl < 0 ? "text-rose-600" : dl <= 30 ? "text-amber-600" : "text-slate-600"}`}>
                          {dl < 0 ? `منتهٍ (${Math.abs(dl)} يوم)` : `${dl} يوماً`}
                        </span>
                      )}
                    </td>
                    <td className="text-xs font-extrabold text-emerald-600">{formatMoney(paidBySchool.get(s.id) ?? 0)}</td>
                    <td className="text-xs font-bold text-slate-600">{p ? formatMoney(p.price) : "—"}</td>
                    <td>
                      <Link href={`/platform/schools/${s.id}`} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold text-brand-600 hover:bg-brand-50">
                        {s.status === "PENDING" ? "مراجعة" : s.status === "ACTIVE" ? "تجديد / إدارة" : "إدارة"}
                        <ArrowLeft className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <p className="flex items-center justify-center gap-1.5 text-center text-[10px] text-slate-400">
        <RefreshCcw className="h-3 w-3" />
        تُحدَّث الإيرادات تلقائياً عند الموافقة على مدرسة جديدة أو تجديد اشتراك من صفحة تفاصيل المدرسة.
      </p>
    </div>
  );
}
