import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowRight,
  Building2,
  MapPin,
  Phone,
  Mail,
  CalendarDays,
  CreditCard,
  Users,
  GraduationCap,
  Layers,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Ban,
  RefreshCcw,
  ArrowUpCircle,
  History,
  Wallet,
  Percent,
  FileText,
  UserCheck,
  CircleDollarSign,
  AlertTriangle,
  Pencil,
  Trash2,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePlatformAdmin } from "@/lib/auth";
import {
  approveSchoolAction,
  renewSubscriptionAction,
  changePlanAction,
  suspendSchoolAction,
  reactivateSchoolAction,
  updateSchoolAction,
  deleteSchoolAction,
} from "@/app/actions/platform";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { Alert } from "@/components/ui/Alert";
import { ProgressBar } from "@/components/charts/ProgressBar";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { StateForm } from "@/components/forms/StateForm";
import { Avatar } from "@/components/ui/Avatar";
import { formatDate, formatDateTime, formatMoney, percent } from "@/lib/utils";
import { PLANS, PLAN_MAP, SCHOOL_STATUS, ROLE_LABELS, AUDIENCES } from "@/lib/constants";

export const metadata: Metadata = { title: "تفاصيل المدرسة" };

const DAY = 24 * 60 * 60 * 1000;

const ROLE_BADGE: Record<string, string> = {
  SCHOOL_ADMIN: "bg-brand-50 text-brand-700",
  TEACHER: "bg-sky-50 text-sky-700",
  STUDENT: "bg-violet-50 text-violet-700",
  PARENT: "bg-amber-50 text-amber-700",
  ACCOUNTANT: "bg-emerald-50 text-emerald-700",
  PLATFORM_ADMIN: "bg-slate-100 text-slate-700",
};

export default async function PlatformSchoolDetailPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { done?: string; error?: string };
}) {
  const user = await requirePlatformAdmin();

  const school = await prisma.school.findUnique({
    where: { id: params.id },
    include: {
      users: {
        orderBy: [{ role: "asc" }, { name: "asc" }],
        select: { id: true, name: true, email: true, phone: true, role: true, active: true, createdAt: true },
      },
      subscriptionPayments: { orderBy: { paidAt: "desc" } },
      auditLogs: { orderBy: { createdAt: "desc" }, take: 25 },
      _count: {
        select: {
          students: true,
          teachers: true,
          parents: true,
          classes: true,
          subjects: true,
          gradeLevels: true,
          exams: true,
          invoices: true,
          announcements: true,
        },
      },
    },
  });

  if (!school) notFound();

  const plan = PLAN_MAP[school.plan];
  const status = SCHOOL_STATUS[school.status] ?? SCHOOL_STATUS.PENDING;
  const now = new Date();
  const dl = school.subscriptionEnd
    ? Math.ceil((new Date(school.subscriptionEnd).getTime() - now.getTime()) / DAY)
    : null;
  const usage = percent(school._count.students, school.maxStudents);
  const totalPaid = school.subscriptionPayments.reduce((s, p) => s + p.amount, 0);
  const activeUsers = school.users.filter((u) => u.active).length;
  const renewalPrice = plan?.price ?? 700;
  const basePath = `/platform/schools/${school.id}`;

  const subPercent =
    school.subscriptionStart && school.subscriptionEnd
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(
              ((now.getTime() - new Date(school.subscriptionStart).getTime()) /
                (new Date(school.subscriptionEnd).getTime() - new Date(school.subscriptionStart).getTime())) *
                100
            )
          )
        )
      : 0;

  const doneMessages: Record<string, string> = {
    approved: `تمت الموافقة على مدرسة ${school.name} وتفعيل اشتراك ${plan?.name ?? school.plan} لمدة سنة كاملة.`,
    renewed: `تم تجديد اشتراك مدرسة ${school.name} لمدة سنة إضافية وتسجيل دفعة بقيمة ${formatMoney(renewalPrice)}.`,
    plan: `تم تحديث باقة المدرسة إلى ${plan?.name ?? school.plan}.`,
    suspended: `تم إيقاف مدرسة ${school.name} مؤقتاً.`,
    reactivated: `تمت إعادة تفعيل مدرسة ${school.name}.`,
    updated: `تم حفظ بيانات مدرسة ${school.name} بنجاح.`,
    already: "المدرسة مفعلة بالفعل.",
  };

  return (
    <div className="space-y-6">
      <div>
        <Link href="/platform/schools" className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-brand-600">
          <ArrowRight className="h-3.5 w-3.5" />
          العودة إلى المدارس
        </Link>
        <PageHeader
          title={school.name}
          subtitle={`${school.city}${school.stage ? ` · ${school.stage}` : ""} · مسجلة في ${formatDate(school.createdAt)}`}
          badge={
            <span className={`badge ${status.classes}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
              {status.label}
            </span>
          }
          actions={
            <span className="badge bg-violet-50 px-3 py-1.5 text-violet-700 ring-1 ring-violet-200">
              <CreditCard className="h-3.5 w-3.5" />
              {plan?.name ?? school.plan}
            </span>
          }
        />
      </div>

      {searchParams.done && doneMessages[searchParams.done] && (
        <Alert tone="success">{doneMessages[searchParams.done]}</Alert>
      )}
      {searchParams.error === "delete-name" && (
        <Alert tone="error">
          لم يتم حذف المدرسة: اسم التأكيد غير مطابق. اكتب اسم المدرسة كما هو بالضبط ثم أعد المحاولة.
        </Alert>
      )}
      {school.status === "PENDING" && (
        <Alert tone="info">
          <p className="text-xs leading-relaxed">
            هذه المدرسة مقدمة طلب تسجيل جديد ولم يتم تفعيلها بعد. راجع بياناتها ثم اضغط «الموافقة وتفعيل الاشتراك» لإنشاء اشتراك سنوي بقيمة {formatMoney(renewalPrice)} وتسجيل أول دفعة وإشعار مدير المدرسة.
          </p>
        </Alert>
      )}
      {school.status === "ACTIVE" && dl !== null && dl < 0 && (
        <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          انتهى اشتراك المدرسة منذ {Math.abs(dl)} يوماً. يمكنك تجديده من بطاقة «إدارة الاشتراك» بالأسفل.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="الطلاب المسجلون" value={school._count.students.toLocaleString("en-US")} hint={`من أصل ${school.maxStudents.toLocaleString("en-US")} (${usage}%)`} icon={<Users className="h-5 w-5" />} tone="brand" />
        <StatCard title="المعلمون" value={school._count.teachers.toLocaleString("en-US")} hint={`${school._count.classes} فصلاً · ${school._count.subjects} مادة`} icon={<GraduationCap className="h-5 w-5" />} tone="sky" />
        <StatCard title="حسابات المستخدمين" value={school.users.length.toLocaleString("en-US")} hint={`${activeUsers} حساب نشط`} icon={<UserCheck className="h-5 w-5" />} tone="violet" />
        <StatCard title="إجمالي المدفوعات" value={formatMoney(totalPaid)} hint={`${school.subscriptionPayments.length} دفعة اشتراك`} icon={<Wallet className="h-5 w-5" />} tone="amber" />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* بيانات المدرسة */}
        <div className="card card-pad xl:col-span-2">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <Building2 className="h-5 w-5" />
            </span>
            <div>
              <h2 className="section-title">بيانات المدرسة</h2>
              <p className="muted mt-0.5">المعلومات الأساسية المسجلة عند تقديم الطلب</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-[10px] font-bold text-slate-400">اسم المدرسة</p>
              <p className="mt-1 text-sm font-extrabold text-slate-800">{school.name}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-[10px] font-bold text-slate-400">المدينة / المنطقة</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-700">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {school.city}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-[10px] font-bold text-slate-400">المرحلة الدراسية</p>
              <p className="mt-1 text-sm font-bold text-slate-700">{school.stage ?? "غير محددة"}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-[10px] font-bold text-slate-400">تاريخ الانضمام للمنصة</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-700">
                <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                {formatDate(school.createdAt)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-[10px] font-bold text-slate-400">هاتف المدرسة</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-700" dir="ltr">
                <Phone className="h-3.5 w-3.5 text-slate-400" />
                {school.phone ?? "—"}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-[10px] font-bold text-slate-400">البريد الرسمي</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-700" dir="ltr">
                <Mail className="h-3.5 w-3.5 text-slate-400" />
                {school.email ?? "—"}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5 sm:col-span-2">
              <p className="text-[10px] font-bold text-slate-400">العنوان التفصيلي</p>
              <p className="mt-1 text-sm font-bold text-slate-700">{school.address ?? "—"}</p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "المراحل والصفوف", value: school._count.gradeLevels, icon: Layers },
              { label: "الفصول (الشعب)", value: school._count.classes, icon: Building2 },
              { label: "أولياء الأمور", value: school._count.parents, icon: Users },
              { label: "الاختبارات", value: school._count.exams, icon: FileText },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="flex items-center gap-2.5 rounded-xl border border-slate-100 px-3 py-2.5">
                  <Icon className="h-4 w-4 shrink-0 text-slate-300" />
                  <div>
                    <p className="text-base font-black text-slate-800">{item.value}</p>
                    <p className="text-[10px] font-bold text-slate-400">{item.label}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <details className="group mt-5 rounded-xl border border-slate-200 bg-slate-50/60">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3">
              <span className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-700">
                <Pencil className="h-4 w-4 text-brand-600" />
                تعديل بيانات المدرسة
              </span>
              <span className="text-[10px] font-bold text-slate-400 group-open:hidden">فتح النموذج</span>
              <span className="hidden text-[10px] font-bold text-slate-400 group-open:inline">إغلاق</span>
            </summary>
            <div className="border-t border-slate-200 p-4">
              <StateForm
                action={updateSchoolAction}
                submitLabel="حفظ التعديلات"
                pendingLabel="جارٍ الحفظ..."
                buttonClassName="btn-primary"
                resetOnSuccess={false}
                className="space-y-4"
              >
                <input type="hidden" name="schoolId" value={school.id} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="edit-name" className="label">اسم المدرسة *</label>
                    <input id="edit-name" name="name" required maxLength={120} defaultValue={school.name} className="input" />
                  </div>
                  <div>
                    <label htmlFor="edit-city" className="label">المدينة / المنطقة *</label>
                    <input id="edit-city" name="city" required maxLength={80} defaultValue={school.city} className="input" />
                  </div>
                  <div>
                    <label htmlFor="edit-stage" className="label">المرحلة الدراسية</label>
                    <input id="edit-stage" name="stage" defaultValue={school.stage ?? ""} className="input" placeholder="مثال: ابتدائي · متوسط · ثانوي" />
                  </div>
                  <div>
                    <label htmlFor="edit-phone" className="label">هاتف المدرسة</label>
                    <input id="edit-phone" name="phone" defaultValue={school.phone ?? ""} className="input" dir="ltr" placeholder="+967 7xx xxx xxx" />
                  </div>
                  <div>
                    <label htmlFor="edit-email" className="label">البريد الرسمي</label>
                    <input id="edit-email" name="email" type="email" defaultValue={school.email ?? ""} className="input" dir="ltr" placeholder="school@example.com" />
                  </div>
                  <div>
                    <label htmlFor="edit-address" className="label">العنوان التفصيلي</label>
                    <input id="edit-address" name="address" defaultValue={school.address ?? ""} className="input" />
                  </div>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-400">
                  تعديل الاسم والبيانات يظهر مباشرة لمدير المدرسة وجميع مستخدميها. لا يؤثر على الاشتراك أو الباقة.
                </p>
              </StateForm>
            </div>
          </details>
        </div>

        {/* إدارة الاشتراك */}
        <div className="space-y-5">
          <div className="card card-pad">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                  <CreditCard className="h-4 w-4" />
                </span>
                <h2 className="section-title">إدارة الاشتراك</h2>
              </div>
              <span className={`badge ${status.classes}`}>{status.label}</span>
            </div>

            <div className="rounded-xl bg-gradient-to-l from-brand-600 to-brand-700 px-4 py-3.5 text-white">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-semibold text-brand-100">الباقة الحالية</p>
                  <p className="mt-0.5 text-base font-black">{plan?.name ?? school.plan}</p>
                </div>
                <p className="text-sm font-black">{formatMoney(plan?.price ?? 0)}<span className="text-[10px] font-semibold text-brand-100"> / {plan?.period}</span></p>
              </div>
            </div>

            <dl className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <dt className="font-semibold text-slate-500">بداية الاشتراك</dt>
                <dd className="font-bold text-slate-700">{school.subscriptionStart ? formatDate(school.subscriptionStart) : "—"}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="font-semibold text-slate-500">نهاية الاشتراك</dt>
                <dd className="font-bold text-slate-700">{school.subscriptionEnd ? formatDate(school.subscriptionEnd) : "—"}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="font-semibold text-slate-500">الحالة الزمنية</dt>
                <dd className={`font-extrabold ${dl === null ? "text-slate-400" : dl < 0 ? "text-rose-600" : dl <= 30 ? "text-amber-600" : "text-emerald-600"}`}>
                  {dl === null ? "غير مفعل" : dl < 0 ? `منتهٍ منذ ${Math.abs(dl)} يوماً` : `متبقٍ ${dl} يوماً`}
                </dd>
              </div>
            </dl>

            {school.subscriptionEnd && (
              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold text-slate-400">
                  <span>تقدم فترة الاشتراك</span>
                  <span>{subPercent}%</span>
                </div>
                <ProgressBar value={subPercent} color={subPercent > 85 ? "bg-rose-500" : "bg-brand-500"} />
              </div>
            )}

            <div className="mt-4 rounded-xl bg-slate-50 p-3.5">
              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                <span className="font-bold text-slate-500">استهلاك حد الطلاب</span>
                <span className="font-extrabold text-slate-700">{school._count.students} / {school.maxStudents}</span>
              </div>
              <ProgressBar value={usage} color={usage >= 90 ? "bg-rose-500" : "bg-brand-500"} />
              <div className="mt-2 flex items-center justify-between text-[10px] font-semibold text-slate-400">
                <span>{usage}% مستخدم</span>
                <span>سعة باقة {plan?.name?.replace("الباقة ", "") ?? school.plan}</span>
              </div>
            </div>
          </div>

          <div className="card card-pad space-y-4">
            <h2 className="section-title">إجراءات الاشتراك</h2>

            {school.status === "PENDING" && (
              <form action={approveSchoolAction}>
                <input type="hidden" name="schoolId" value={school.id} />
                <input type="hidden" name="redirectTo" value={`${basePath}?done=approved`} />
                <ConfirmSubmit
                  message={`سيتم تفعيل مدرسة ${school.name} واشتراكها السنوي (${plan?.name ?? school.plan} — ${formatMoney(renewalPrice)}) وتسجيل أول دفعة. هل أنت متأكد؟`}
                  className="btn-primary w-full !justify-center !text-white hover:!bg-brand-700"
                  title="الموافقة وتفعيل الاشتراك"
                >
                  <ShieldCheck className="h-4 w-4" />
                  الموافقة وتفعيل الاشتراك
                </ConfirmSubmit>
                <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                  يُنشئ الإجراء اشتراكاً سنوياً بقيمة {formatMoney(renewalPrice)} ويسجل دفعة اشتراك ويشعر مدير المدرسة.
                </p>
              </form>
            )}

            {school.status !== "PENDING" && (
              <form action={renewSubscriptionAction}>
                <input type="hidden" name="schoolId" value={school.id} />
                <input type="hidden" name="redirectTo" value={`${basePath}?done=renewed`} />
                <ConfirmSubmit
                  message={`سيتم تجديد اشتراك ${school.name} لمدة 365 يوماً بقيمة ${formatMoney(renewalPrice)} وتسجيل دفعة اشتراك. هل أنت متأكد؟`}
                  className="btn-primary w-full !justify-center !text-white hover:!bg-brand-700"
                  title="تجديد الاشتراك"
                >
                  <RefreshCcw className="h-4 w-4" />
                  تجديد سنة ({formatMoney(renewalPrice)})
                </ConfirmSubmit>
                <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                  {dl !== null && dl > 0
                    ? `تُضاف السنة الجديدة إلى نهاية الاشتراك الحالي (${formatDate(school.subscriptionEnd!)}).`
                    : "يبدأ الاشتراك الجديد اعتباراً من تاريخ اليوم."}
                </p>
              </form>
            )}

            <form action={changePlanAction} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
              <input type="hidden" name="schoolId" value={school.id} />
              <input type="hidden" name="redirectTo" value={`${basePath}?done=plan`} />
              <label className="label" htmlFor="plan-change">تغيير الباقة</label>
              <select id="plan-change" name="plan" defaultValue={school.plan} className="input">
                {PLANS.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name} — {formatMoney(p.price)} / {p.period}
                  </option>
                ))}
              </select>
              <p className="hint">يُحدّث حد الطلاب تلقائياً حسب الباقة الجديدة. لا يؤثر على دفعات الاشتراك المسجلة.</p>
              <SubmitButton className="btn-secondary btn-sm mt-3 w-full" pendingText="جارٍ التحديث...">
                <ArrowUpCircle className="h-3.5 w-3.5" />
                تحديث الباقة
              </SubmitButton>
            </form>

            {school.status === "ACTIVE" && (
              <form action={suspendSchoolAction} className="border-t border-slate-100 pt-4">
                <input type="hidden" name="schoolId" value={school.id} />
                <input type="hidden" name="redirectTo" value={`${basePath}?done=suspended`} />
                <ConfirmSubmit
                  message={`سيتم إيقاف مدرسة ${school.name} مؤقتاً ولن يتمكن جميع مستخدميها من الدخول للنظام أو التطبيق. هل أنت متأكد؟`}
                  className="w-full !justify-center !border !border-rose-200 !bg-rose-50 !py-2.5 !text-rose-700 hover:!bg-rose-100"
                  title="إيقاف المدرسة"
                >
                  <Ban className="h-4 w-4" />
                  إيقاف المدرسة مؤقتاً
                </ConfirmSubmit>
              </form>
            )}

            {school.status === "SUSPENDED" && (
              <form action={reactivateSchoolAction} className="border-t border-slate-100 pt-4">
                <input type="hidden" name="schoolId" value={school.id} />
                <input type="hidden" name="redirectTo" value={`${basePath}?done=reactivated`} />
                <ConfirmSubmit
                  message={`سيتم إعادة تفعيل مدرسة ${school.name} واستعادة وصول مستخدميها. هل أنت متأكد؟`}
                  className="btn-primary w-full !justify-center !text-white hover:!bg-brand-700"
                  title="إعادة تفعيل المدرسة"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  إعادة تفعيل المدرسة
                </ConfirmSubmit>
              </form>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* المستخدمون */}
        <div className="card overflow-hidden xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="section-title">حسابات المستخدمين</h2>
              <p className="muted mt-0.5">{school.users.length} حساباً مسجلاً في المدرسة · {activeUsers} نشط</p>
            </div>
            <span className="badge bg-slate-100 text-slate-600">
              <Users className="h-3.5 w-3.5" />
              عزل بيانات تام
            </span>
          </div>
          <div className="table-scroll max-h-[430px] overflow-y-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>المستخدم</th>
                  <th>الدور</th>
                  <th>الجوال</th>
                  <th>الحالة</th>
                  <th>تاريخ الإنشاء</th>
                </tr>
              </thead>
              <tbody>
                {school.users.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-slate-400">لا توجد حسابات مسجلة.</td>
                  </tr>
                )}
                {school.users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={u.name} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-slate-700">{u.name}</p>
                          <p className="truncate text-[10px] text-slate-400" dir="ltr">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${ROLE_BADGE[u.role] ?? "bg-slate-100 text-slate-600"}`}>
                        {ROLE_LABELS[u.role] ?? u.role}
                      </span>
                    </td>
                    <td className="text-xs text-slate-500" dir="ltr">{u.phone ?? "—"}</td>
                    <td>
                      <span className={`badge ${u.active ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                        {u.active ? "نشط" : "موقوف"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap text-xs text-slate-500">{formatDate(u.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* سجل العمليات */}
        <div className="card overflow-hidden">
          <div className="flex items-center gap-2.5 border-b border-slate-100 px-5 py-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
              <History className="h-4 w-4" />
            </span>
            <div>
              <h2 className="section-title">آخر العمليات</h2>
              <p className="muted mt-0.5">آخر 25 عملية على المدرسة</p>
            </div>
          </div>
          <div className="max-h-[430px] divide-y divide-slate-100 overflow-y-auto">
            {school.auditLogs.length === 0 && (
              <p className="px-5 py-10 text-center text-xs text-slate-400">لا توجد عمليات مسجلة.</p>
            )}
            {school.auditLogs.map((log) => (
              <div key={log.id} className="px-5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="badge bg-slate-100 text-[10px] text-slate-600">{log.action}</span>
                  <span className="text-[10px] text-slate-400">{formatDateTime(log.createdAt)}</span>
                </div>
                <p className="mt-1.5 text-[11px] font-bold text-slate-700">{log.userName ?? "النظام"} — {log.entity}</p>
                {log.meta && <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-400">{log.meta}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* دفعات الاشتراك */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="section-title">دفعات الاشتراك</h2>
            <p className="muted mt-0.5">{school.subscriptionPayments.length} دفعة بإجمالي {formatMoney(totalPaid)}</p>
          </div>
          <Link href="/platform/subscriptions" className="btn-secondary btn-sm">
            <CircleDollarSign className="h-3.5 w-3.5" />
            كل الاشتراكات
          </Link>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>تاريخ الدفع</th>
                <th>الباقة</th>
                <th>الفترة</th>
                <th>المبلغ</th>
                <th>ملاحظة</th>
              </tr>
            </thead>
            <tbody>
              {school.subscriptionPayments.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-slate-400">لم تُسجل دفعات اشتراك لهذه المدرسة بعد.</td>
                </tr>
              )}
              {school.subscriptionPayments.map((p, idx) => (
                <tr key={p.id}>
                  <td className="text-xs text-slate-400">{idx + 1}</td>
                  <td className="text-xs font-semibold text-slate-600">{formatDate(p.paidAt)}</td>
                  <td>
                    <span className="badge bg-violet-50 text-violet-700">{PLAN_MAP[p.plan]?.name ?? p.plan}</span>
                  </td>
                  <td className="text-xs text-slate-500">{p.period}</td>
                  <td className="text-xs font-extrabold text-emerald-600">{formatMoney(p.amount)}</td>
                  <td className="text-xs text-slate-500">{p.note ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* حذف المدرسة */}
      <div className="card border border-rose-200 bg-rose-50/40 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
            <Trash2 className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="section-title text-rose-700">حذف المدرسة نهائياً</h2>
            <p className="mt-1 text-xs leading-relaxed text-rose-600">
              سيتم حذف مدرسة «{school.name}» وجميع بياناتها نهائياً: المستخدمون، الطلاب، أولياء الأمور، المعلمون،
              الفصول، الحضور، الاختبارات والدرجات، الرسوم والفواتير والمدفوعات، الإشعارات، ودفعات الاشتراك.
              <strong className="font-extrabold"> لا يمكن التراجع عن هذا الإجراء.</strong>
            </p>
            <form action={deleteSchoolAction} className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <input type="hidden" name="schoolId" value={school.id} />
              <div>
                <label htmlFor="confirmName" className="label">
                  للتأكيد اكتب اسم المدرسة كما هو: <span className="font-black text-rose-700">{school.name}</span>
                </label>
                <input
                  id="confirmName"
                  name="confirmName"
                  required
                  autoComplete="off"
                  className="input"
                  placeholder={school.name}
                />
              </div>
              <ConfirmSubmit
                message={`سيتم حذف مدرسة ${school.name} وكل بياناتها وحساباتها نهائياً. لا يمكن التراجع. هل أنت متأكد؟`}
                className="w-full !justify-center !border !border-rose-300 !bg-rose-600 !px-5 !py-2.5 !text-white hover:!bg-rose-700 sm:w-auto"
                title="حذف المدرسة نهائياً"
              >
                <Trash2 className="h-4 w-4" />
                حذف المدرسة نهائياً
              </ConfirmSubmit>
            </form>
          </div>
        </div>
      </div>

      <p className="text-center text-[10px] text-slate-400">
        جميع البيانات المعروضة تخص المدرسة المحددة فقط · منصة مدرستي الذكية — إدارة المنصة ({user.name})
      </p>
    </div>
  );
}
