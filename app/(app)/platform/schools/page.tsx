import Link from "next/link";
import type { Metadata } from "next";
import {
  Building2,
  CheckCircle2,
  Clock,
  Ban,
  Users,
  Search,
  Download,
  ArrowLeft,
  Wallet,
  CalendarClock,
  GraduationCap,
  Plus,
  Filter,
  ShieldCheck,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePlatformAdmin } from "@/lib/auth";
import { approveSchoolAction, suspendSchoolAction, reactivateSchoolAction } from "@/app/actions/platform";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { ProgressBar } from "@/components/charts/ProgressBar";
import { formatDate, formatMoney, percent } from "@/lib/utils";
import { PLANS, PLAN_MAP, SCHOOL_STATUS } from "@/lib/constants";

export const metadata: Metadata = { title: "إدارة المدارس" };

const DAY = 24 * 60 * 60 * 1000;

function daysLeft(end: Date | null) {
  if (!end) return null;
  return Math.ceil((new Date(end).getTime() - Date.now()) / DAY);
}

export default async function PlatformSchoolsPage({
  searchParams,
}: {
  searchParams: { q?: string; status?: string; plan?: string; done?: string };
}) {
  await requirePlatformAdmin();
  const q = (searchParams.q ?? "").trim();
  const status = searchParams.status && SCHOOL_STATUS[searchParams.status] ? searchParams.status : "";
  const plan = searchParams.plan && PLAN_MAP[searchParams.plan] ? searchParams.plan : "";

  const where = {
    ...(status ? { status } : {}),
    ...(plan ? { plan } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q } },
            { city: { contains: q } },
            { email: { contains: q } },
            { phone: { contains: q } },
            { users: { some: { role: "SCHOOL_ADMIN", OR: [{ name: { contains: q } }, { email: { contains: q } }] } } },
          ],
        }
      : {}),
  };

  const [schools, statusGroups, planGroups, totalStudents, totalTeachers, pendingSchools] = await Promise.all([
    prisma.school.findMany({
      where,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      include: {
        _count: { select: { students: true, teachers: true, users: true, classes: true } },
        users: {
          where: { role: "SCHOOL_ADMIN" },
          select: { name: true, email: true, phone: true },
          take: 1,
        },
      },
    }),
    prisma.school.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.school.groupBy({ by: ["plan"], _count: { _all: true } }),
    prisma.student.count(),
    prisma.teacher.count(),
    prisma.school.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, city: true, plan: true, createdAt: true },
    }),
  ]);

  const countByStatus = (s: string) => statusGroups.find((g) => g.status === s)?._count._all ?? 0;
  const totalSchools = statusGroups.reduce((sum, g) => sum + g._count._all, 0);
  const isFiltered = Boolean(q || status || plan);

  const doneMessages: Record<string, string> = {
    approved: "تمت الموافقة على المدرسة وتفعيل اشتراكها السنوي.",
    suspended: "تم إيقاف المدرسة مؤقتاً ولن يتمكن مستخدموها من الدخول.",
    reactivated: "تمت إعادة تفعيل المدرسة بنجاح.",
    deleted: "تم حذف المدرسة وجميع بياناتها وحساباتها نهائياً.",
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="إدارة المدارس"
        subtitle="مراجعة طلبات التسجيل، تفعيل الاشتراكات، ومتابعة حالة كل مدرسة على المنصة"
        actions={
          <a href="/api/export?type=platform_schools" className="btn-secondary">
            <Download className="h-4 w-4" />
            تصدير Excel
          </a>
        }
      />

      {searchParams.done && doneMessages[searchParams.done] && (
        <Alert tone="success">{doneMessages[searchParams.done]}</Alert>
      )}

      {pendingSchools.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <Clock className="h-4.5 w-4.5" />
              </span>
              <div>
                <p className="text-sm font-extrabold text-amber-900">
                  {pendingSchools.length === 1 ? "طلب تسجيل مدرسة بانتظار المراجعة" : `${pendingSchools.length} طلبات تسجيل بانتظار المراجعة`}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-amber-700">
                  {pendingSchools.map((p) => `${p.name} (${p.city})`).join(" · ")}
                </p>
              </div>
            </div>
            {status !== "PENDING" && (
              <Link href="/platform/schools?status=PENDING" className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-600">
                عرض الطلبات فقط
                <ArrowLeft className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="إجمالي المدارس" value={totalSchools.toLocaleString("en-US")} hint={`${countByStatus("ACTIVE")} نشطة · ${countByStatus("PENDING")} معلقة`} icon={<Building2 className="h-5 w-5" />} tone="brand" />
        <StatCard title="مدارس نشطة" value={countByStatus("ACTIVE").toLocaleString("en-US")} hint="اشتراكات مفعلة" icon={<CheckCircle2 className="h-5 w-5" />} tone="sky" />
        <StatCard title="طلبات معلقة" value={countByStatus("PENDING").toLocaleString("en-US")} hint="بانتظار الموافقة" icon={<Clock className="h-5 w-5" />} tone="amber" />
        <StatCard title="مدارس موقوفة" value={countByStatus("SUSPENDED").toLocaleString("en-US")} hint="تم إيقاف وصولها مؤقتاً" icon={<Ban className="h-5 w-5" />} tone="rose" />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {PLANS.map((p) => {
          const count = planGroups.find((g) => g.plan === p.code)?._count._all ?? 0;
          const activeCount = schools.filter((s) => s.status === "ACTIVE" && s.plan === p.code).length;
          return (
            <div key={p.code} className="card card-pad">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-slate-700">{p.name}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{formatMoney(p.price)} / {p.period}</p>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Wallet className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 flex items-end justify-between">
                <p className="text-2xl font-black text-slate-900">{count}</p>
                <p className="text-[11px] font-semibold text-slate-400">{activeCount} نشطة · {count - activeCount} أخرى</p>
              </div>
              <ProgressBar value={percent(activeCount, Math.max(count, 1))} className="mt-3" />
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5 text-slate-400" /> إجمالي الطلاب: <strong className="text-slate-700">{totalStudents.toLocaleString("en-US")}</strong></span>
        <span className="inline-flex items-center gap-1.5"><GraduationCap className="h-3.5 w-3.5 text-slate-400" /> إجمالي المعلمين: <strong className="text-slate-700">{totalTeachers.toLocaleString("en-US")}</strong></span>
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
                placeholder="ابحث باسم المدرسة أو المدينة أو مدير المدرسة أو البريد..."
                className="input pr-10"
              />
            </div>
            <select name="status" defaultValue={status} className="input lg:w-44">
              <option value="">جميع الحالات</option>
              {Object.entries(SCHOOL_STATUS).map(([code, meta]) => (
                <option key={code} value={code}>{meta.label}</option>
              ))}
            </select>
            <select name="plan" defaultValue={plan} className="input lg:w-44">
              <option value="">جميع الباقات</option>
              {PLANS.map((p) => (
                <option key={p.code} value={p.code}>{p.name}</option>
              ))}
            </select>
            <button type="submit" className="btn-primary shrink-0">
              <Filter className="h-4 w-4" />
              تصفية
            </button>
            {isFiltered && <Link href="/platform/schools" className="btn-ghost shrink-0">مسح</Link>}
          </form>
        </div>

        {schools.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-7 w-7" />}
            title={isFiltered ? "لا توجد مدارس مطابقة" : "لا توجد مدارس مسجلة"}
            description={isFiltered ? "جرّب تغيير كلمات البحث أو الحالة أو الباقة." : "ستظهر هنا المدارس التي تسجل نفسها عبر صفحة طلب الانضمام."}
            action={isFiltered ? <Link href="/platform/schools" className="btn-secondary">عرض جميع المدارس</Link> : undefined}
          />
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>المدرسة</th>
                  <th>مدير المدرسة</th>
                  <th>الباقة</th>
                  <th>الحالة</th>
                  <th>الطلاب</th>
                  <th>نهاية الاشتراك</th>
                  <th>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {schools.map((s) => {
                  const st = SCHOOL_STATUS[s.status] ?? SCHOOL_STATUS.PENDING;
                  const p = PLAN_MAP[s.plan];
                  const admin = s.users[0];
                  const dl = daysLeft(s.subscriptionEnd);
                  const usage = percent(s._count.students, s.maxStudents);
                  return (
                    <tr key={s.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                            <Building2 className="h-4.5 w-4.5" />
                          </span>
                          <div className="min-w-0">
                            <Link href={`/platform/schools/${s.id}`} className="text-xs font-extrabold text-slate-800 hover:text-brand-600">
                              {s.name}
                            </Link>
                            <p className="mt-0.5 text-[11px] text-slate-400">{s.city} · {s._count.classes} فصلاً · {s._count.users} مستخدماً</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        {admin ? (
                          <>
                            <p className="text-xs font-bold text-slate-700">{admin.name}</p>
                            <p className="mt-0.5 text-[10px] text-slate-400" dir="ltr">{admin.email}</p>
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td>
                        <span className="badge bg-violet-50 text-violet-700">{p?.name ?? s.plan}</span>
                        <p className="mt-1 text-[10px] font-semibold text-slate-400">{p ? formatMoney(p.price) : ""} / {p?.period}</p>
                      </td>
                      <td>
                        <span className={`badge ${st.classes}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                          {st.label}
                        </span>
                      </td>
                      <td>
                        <p className="text-xs font-extrabold text-slate-700" dir="ltr">
                          {s._count.students.toLocaleString("en-US")} / {s.maxStudents.toLocaleString("en-US")}
                        </p>
                        <ProgressBar
                          value={usage}
                          color={usage >= 90 ? "bg-rose-500" : "bg-brand-500"}
                          height="h-1.5"
                          className="mt-1.5 !w-24"
                        />
                      </td>
                      <td>
                        {s.subscriptionEnd ? (
                          <div>
                            <p className="text-xs font-semibold text-slate-600">{formatDate(s.subscriptionEnd)}</p>
                            <p className={`mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold ${dl !== null && dl < 0 ? "text-rose-600" : dl !== null && dl <= 30 ? "text-amber-600" : "text-slate-400"}`}>
                              <CalendarClock className="h-3 w-3" />
                              {dl === null ? "" : dl < 0 ? `منتهٍ منذ ${Math.abs(dl)} يوماً` : `متبقٍ ${dl} يوماً`}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">لم يُفعّل بعد</span>
                        )}
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {s.status === "PENDING" && (
                            <form action={approveSchoolAction}>
                              <input type="hidden" name="schoolId" value={s.id} />
                              <input type="hidden" name="redirectTo" value="/platform/schools?done=approved" />
                              <ConfirmSubmit
                                message={`سيتم تفعيل مدرسة ${s.name} واشتراكها السنوي (${p?.name ?? s.plan} — ${formatMoney(p?.price ?? 0)}) وتسجيل أول دفعة. هل أنت متأكد؟`}
                                className="!text-emerald-700 hover:!bg-emerald-50"
                                title="الموافقة وتفعيل الاشتراك"
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                                موافقة وتفعيل
                              </ConfirmSubmit>
                            </form>
                          )}
                          {s.status === "ACTIVE" && (
                            <form action={suspendSchoolAction}>
                              <input type="hidden" name="schoolId" value={s.id} />
                              <input type="hidden" name="redirectTo" value="/platform/schools?done=suspended" />
                              <ConfirmSubmit
                                message={`سيتم إيقاف مدرسة ${s.name} مؤقتاً ولن يتمكن مديرها ومعلموها وطلابها من الدخول. هل أنت متأكد؟`}
                                title="إيقاف المدرسة"
                              >
                                <Ban className="h-3.5 w-3.5" />
                                إيقاف
                              </ConfirmSubmit>
                            </form>
                          )}
                          {s.status === "SUSPENDED" && (
                            <form action={reactivateSchoolAction}>
                              <input type="hidden" name="schoolId" value={s.id} />
                              <input type="hidden" name="redirectTo" value="/platform/schools?done=reactivated" />
                              <ConfirmSubmit
                                message={`سيتم إعادة تفعيل مدرسة ${s.name} واستعادة وصول مستخدميها. هل أنت متأكد؟`}
                                className="!text-emerald-700 hover:!bg-emerald-50"
                                title="إعادة التفعيل"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                إعادة تفعيل
                              </ConfirmSubmit>
                            </form>
                          )}
                          <Link
                            href={`/platform/schools/${s.id}`}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold text-brand-600 hover:bg-brand-50"
                          >
                            التفاصيل
                            <ArrowLeft className="h-3 w-3" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
