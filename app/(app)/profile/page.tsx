import type { Metadata } from "next";
import {
  UserCircle,
  ShieldCheck,
  Mail,
  Phone,
  Building2,
  KeyRound,
  BadgeCheck,
  Save,
  Smartphone,
  Clock,
  GraduationCap,
  Lock,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { updateProfileAction, changePasswordAction } from "@/app/actions/profile";
import { PageHeader } from "@/components/ui/PageHeader";
import { StateForm } from "@/components/forms/StateForm";
import { Avatar } from "@/components/ui/Avatar";
import { formatDate } from "@/lib/utils";
import { ROLE_LABELS, PLAN_MAP } from "@/lib/constants";

export const metadata: Metadata = { title: "الملف الشخصي" };

const ROLE_DESCRIPTIONS: Record<string, string> = {
  PLATFORM_ADMIN: "إدارة المنصة والمدارس المشتركة والاشتراكات والتقارير العامة.",
  SCHOOL_ADMIN: "إدارة المدرسة بكل عناصرها التعليمية والمالية والإدارية.",
  TEACHER: "إدارة فصولك: الحضور، الاختبارات والدرجات، الواجبات والإعلانات.",
  STUDENT: "متابعة جدولك وواجباتك ونتائجك ورسومك والإشعارات.",
  PARENT: "متابعة أبنائك: الحضور، النتائج، الرسوم والإشعارات.",
  ACCOUNTANT: "إدارة الرسوم والفواتير والمصروفات والتقارير المالية.",
};

export default async function ProfilePage() {
  const session = await requireSession();
  const user = await prisma.user.findUnique({
    where: { id: session.id },
    include: { school: true },
  });
  if (!user) return null;

  const plan = user.school?.plan ? PLAN_MAP[user.school.plan] : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="الملف الشخصي"
        subtitle="إدارة بياناتك الشخصية وكلمة المرور وأمان الحساب"
      />

      <div className="card card-pad relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-l from-brand-600 via-brand-700 to-navy-900" />
        <div className="relative flex flex-col gap-4 pt-10 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="rounded-2xl border-4 border-white bg-white shadow-lg">
              <Avatar name={user.name} size="lg" />
            </div>
            <div className="pb-1">
              <h2 className="text-xl font-black text-slate-900">{user.name}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="badge bg-brand-50 text-brand-700 ring-1 ring-brand-200">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  {ROLE_LABELS[user.role] ?? user.role}
                </span>
                {user.school ? (
                  <span className="badge bg-slate-100 text-slate-600">
                    <Building2 className="h-3.5 w-3.5" />
                    {user.school.name}
                  </span>
                ) : (
                  <span className="badge bg-navy-900 text-white">إدارة المنصة</span>
                )}
                {plan && <span className="badge bg-violet-50 text-violet-700">{plan.name}</span>}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pb-1 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5" dir="ltr">
              <Mail className="h-3.5 w-3.5" />
              {user.email}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              عضو منذ {formatDate(user.createdAt)}
            </span>
          </div>
        </div>
        <p className="relative mt-4 rounded-xl bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-500">
          {ROLE_DESCRIPTIONS[user.role] ?? "مستخدم في منصة مدرستي الذكية."}
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card card-pad xl:col-span-2">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <UserCircle className="h-5 w-5" />
            </span>
            <div>
              <h2 className="section-title">البيانات الشخصية</h2>
              <p className="muted mt-0.5">تحديث الاسم ورقم الجوال المرتبطين بحسابك</p>
            </div>
          </div>

          <StateForm
            action={updateProfileAction}
            submitLabel="حفظ التعديلات"
            pendingLabel="جارٍ حفظ التعديلات..."
            resetOnSuccess={false}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="prof-name">الاسم الكامل *</label>
                <input id="prof-name" name="name" required defaultValue={user.name} className="input" />
              </div>
              <div>
                <label className="label" htmlFor="prof-email">البريد الإلكتروني (اسم المستخدم)</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-300" />
                  <input
                    id="prof-email"
                    value={user.email}
                    readOnly
                    disabled
                    className="input cursor-not-allowed bg-slate-50 pr-10 text-slate-400"
                    dir="ltr"
                  />
                </div>
                <p className="hint">لا يمكن تغيير البريد الإلكتروني من هنا. تواصل مع إدارة المدرسة عند الحاجة.</p>
              </div>
              <div>
                <label className="label" htmlFor="prof-phone">رقم الجوال</label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-300" />
                  <input
                    id="prof-phone"
                    name="phone"
                    type="tel"
                    defaultValue={user.phone ?? ""}
                    placeholder="05xxxxxxxx"
                    className="input pr-10"
                    dir="ltr"
                  />
                </div>
                <p className="hint">يظهر لدي إدارة المدرسة للتواصل عند الحاجة.</p>
              </div>
            </div>
          </StateForm>
        </div>

        <div className="space-y-5">
          <div className="card card-pad">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <h2 className="section-title">حالة الحساب</h2>
            </div>
            <dl className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="font-semibold text-slate-500">الدور في النظام</dt>
                <dd className="font-extrabold text-slate-800">{ROLE_LABELS[user.role] ?? user.role}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="font-semibold text-slate-500">حالة الحساب</dt>
                <dd>
                  <span className={`badge ${user.active ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-rose-50 text-rose-700"}`}>
                    {user.active ? "نشط" : "موقوف"}
                  </span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="font-semibold text-slate-500">المدرسة</dt>
                <dd className="font-extrabold text-slate-800">{user.school?.name ?? "إدارة المنصة"}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="font-semibold text-slate-500">الباقة</dt>
                <dd className="font-extrabold text-slate-800">{plan?.name ?? "—"}</dd>
              </div>
            </dl>
          </div>

          <div className="card card-pad">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                <Smartphone className="h-4 w-4" />
              </span>
              <div className="text-xs leading-relaxed text-slate-500">
                <p className="font-extrabold text-slate-700">تطبيق الجوال</p>
                <p className="mt-1">
                  استخدم نفس البريد الإلكتروني وكلمة المرور لتسجيل الدخول إلى تطبيق «مدرستي الذكية» على Android وiPhone. تظهر لك الشاشات المناسبة لدورك تلقائياً.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="card card-pad">
        <div className="mb-5 flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <KeyRound className="h-5 w-5" />
          </span>
          <div>
            <h2 className="section-title">تغيير كلمة المرور</h2>
            <p className="muted mt-0.5">يُنصح باستخدام كلمة مرور قوية لا تقل عن 6 أحرف وتغييرها دورياً</p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <StateForm
              action={changePasswordAction}
              submitLabel="تحديث كلمة المرور"
              pendingLabel="جارٍ تحديث كلمة المرور..."
            >
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="label" htmlFor="pw-current">كلمة المرور الحالية *</label>
                  <input id="pw-current" name="currentPassword" type="password" required className="input" autoComplete="current-password" dir="ltr" />
                </div>
                <div>
                  <label className="label" htmlFor="pw-new">كلمة المرور الجديدة *</label>
                  <input id="pw-new" name="newPassword" type="password" required minLength={6} className="input" autoComplete="new-password" dir="ltr" />
                </div>
                <div>
                  <label className="label" htmlFor="pw-confirm">تأكيد كلمة المرور *</label>
                  <input id="pw-confirm" name="confirmPassword" type="password" required minLength={6} className="input" autoComplete="new-password" dir="ltr" />
                </div>
              </div>
            </StateForm>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-700">
              <Lock className="h-4 w-4 text-slate-400" />
              إرشادات الأمان
            </div>
            <ul className="mt-3 space-y-2 text-[11px] leading-relaxed text-slate-500">
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                استخدم 8 أحرف أو أكثر مع أرقام ورموز.
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                لا تشارك كلمة المرور مع أي شخص آخر.
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                كلمات المرور مشفرة ولا يمكن لأي مسؤول الاطلاع عليها.
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                سجّل الخروج من الأجهزة المشتركة بعد الاستخدام.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
