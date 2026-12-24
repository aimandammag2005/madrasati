import Link from "next/link";
import type { Metadata } from "next";
import {
  Settings,
  Building2,
  BellRing,
  MessageSquare,
  Mail,
  ShieldCheck,
  CreditCard,
  CalendarClock,
  CheckCircle2,
  Users,
  GraduationCap,
  Layers,
  Info,
  Smartphone,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { updateSchoolSettingsAction } from "@/app/actions/settings";
import { PageHeader } from "@/components/ui/PageHeader";
import { StateForm } from "@/components/forms/StateForm";
import { ProgressBar } from "@/components/charts/ProgressBar";
import { formatDate, formatMoney, parseSettings, percent } from "@/lib/utils";
import { PLAN_MAP, PLAN_FEATURE_MATRIX, SCHOOL_STATUS } from "@/lib/constants";

export const metadata: Metadata = { title: "الإعدادات" };

const TOGGLES = [
  { name: "attendanceNotif", label: "إشعارات الغياب", desc: "إشعار ولي الأمر تلقائياً عند تسجيل غياب جديد", icon: BellRing, color: "bg-rose-50 text-rose-600" },
  { name: "gradeNotif", label: "إشعارات الدرجات", desc: "إشعار الطالب وولي الأمر عند نشر نتيجة اختبار", icon: GraduationCap, color: "bg-violet-50 text-violet-600" },
  { name: "homeworkNotif", label: "إشعارات الواجبات", desc: "إشعار الطلاب وأولياء الأمور عند إضافة واجب", icon: Layers, color: "bg-amber-50 text-amber-600" },
  { name: "emailEnabled", label: "إشعارات البريد الإلكتروني", desc: "إرسال ملخصات عبر البريد عند توفر مزود البريد", icon: Mail, color: "bg-sky-50 text-sky-600" },
  { name: "smsEnabled", label: "رسائل SMS", desc: "إرسال تنبيهات نصية عبر مزود الرسائل عند تفعيله", icon: MessageSquare, color: "bg-brand-50 text-brand-600" },
  { name: "whatsappEnabled", label: "رسائل WhatsApp", desc: "إرسال إشعارات واتساب عبر مزود الخدمة عند ربطه", icon: Smartphone, color: "bg-emerald-50 text-emerald-600" },
] as const;

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: { saved?: string };
}) {
  const user = await requireSchoolRole("SCHOOL_ADMIN");
  const schoolId = user.schoolId;

  const school = await prisma.school.findUnique({ where: { id: schoolId } });
  if (!school) return null;

  const settings = parseSettings(school.settings);
  const bool = (key: string) => settings[key] !== false;
  const feeReminderDays = typeof settings.feeReminderDays === "number" ? settings.feeReminderDays : 3;

  const [studentsCount, teachersCount, classesCount, usersCount] = await Promise.all([
    prisma.student.count({ where: { schoolId, status: "ACTIVE" } }),
    prisma.teacher.count({ where: { schoolId } }),
    prisma.classRoom.count({ where: { schoolId } }),
    prisma.user.count({ where: { schoolId, active: true } }),
  ]);

  const plan = PLAN_MAP[school.plan];
  const status = SCHOOL_STATUS[school.status] ?? SCHOOL_STATUS.PENDING;
  const usage = percent(studentsCount, school.maxStudents);
  const daysLeft = school.subscriptionEnd
    ? Math.ceil((new Date(school.subscriptionEnd).getTime() - Date.now()) / (24 * 60 * 60 * 1000))
    : null;
  const subPercent =
    school.subscriptionStart && school.subscriptionEnd
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(
              ((Date.now() - new Date(school.subscriptionStart).getTime()) /
                (new Date(school.subscriptionEnd).getTime() - new Date(school.subscriptionStart).getTime())) *
                100
            )
          )
        )
      : 0;

  const defaultChecked = (key: string) => (settings[key] === undefined ? true : settings[key] === true);

  return (
    <div className="space-y-6">
      <PageHeader
        title="إعدادات المدرسة"
        subtitle="بيانات المدرسة، قنوات الإشعارات، حدود الباقة والاشتراك"
        actions={
          <Link href="/profile" className="btn-secondary">
            <ShieldCheck className="h-4 w-4" />
            أمان الحساب
          </Link>
        }
      />

      {searchParams.saved && (
        <div className="flex items-center gap-2.5 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 ring-1 ring-emerald-200">
          <CheckCircle2 className="h-4 w-4" />
          تم حفظ إعدادات المدرسة بنجاح.
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <div className="card card-pad">
            <div className="mb-5 flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <Building2 className="h-5 w-5" />
              </span>
              <div>
                <h2 className="section-title">بيانات المدرسة</h2>
                <p className="muted mt-0.5">تظهر في الفواتير والتقارير المطبوعة وشاشات الدخول</p>
              </div>
            </div>

            <StateForm
              action={updateSchoolSettingsAction}
              submitLabel="حفظ الإعدادات"
              pendingLabel="جارٍ حفظ الإعدادات..."
              resetOnSuccess={false}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="set-name">اسم المدرسة *</label>
                  <input id="set-name" name="name" required defaultValue={school.name} className="input" />
                </div>
                <div>
                  <label className="label" htmlFor="set-city">المدينة *</label>
                  <input id="set-city" name="city" required defaultValue={school.city} className="input" />
                </div>
                <div>
                  <label className="label" htmlFor="set-stage">المرحلة الدراسية</label>
                  <select id="set-stage" name="stage" defaultValue={school.stage ?? ""} className="input">
                    <option value="">— غير محددة —</option>
                    <option value="ابتدائي">ابتدائي</option>
                    <option value="متوسط">متوسط</option>
                    <option value="ثانوي">ثانوي</option>
                    <option value="ابتدائي ومتوسط">ابتدائي ومتوسط</option>
                    <option value="متوسط وثانوي">متوسط وثانوي</option>
                    <option value="جميع المراحل">جميع المراحل</option>
                    <option value="رياض أطفال">رياض أطفال</option>
                    <option value="عالمية">عالمية</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="set-address">العنوان التفصيلي</label>
                  <input id="set-address" name="address" defaultValue={school.address ?? ""} className="input" placeholder="الحي، الشارع، رقم المبنى" />
                </div>
                <div>
                  <label className="label" htmlFor="set-phone">هاتف المدرسة</label>
                  <input id="set-phone" name="phone" defaultValue={school.phone ?? ""} className="input" placeholder="011xxxxxxx" dir="ltr" />
                </div>
                <div>
                  <label className="label" htmlFor="set-email">البريد الرسمي</label>
                  <input id="set-email" name="email" type="email" defaultValue={school.email ?? ""} className="input" placeholder="info@school.sa" dir="ltr" />
                </div>
              </div>

              <div className="mt-7 border-t border-slate-100 pt-6">
                <div className="mb-4 flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                    <BellRing className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-800">قنوات الإشعارات والتنبيهات</h3>
                    <p className="mt-0.5 text-[11px] text-slate-400">تحكم في الإشعارات التي يستلمها أولياء الأمور والطلاب والمعلمون</p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {TOGGLES.map((t) => {
                    const Icon = t.icon;
                    return (
                      <label
                        key={t.name}
                        className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 transition hover:border-brand-200 hover:bg-brand-50/20"
                      >
                        <input
                          type="checkbox"
                          name={t.name}
                          defaultChecked={defaultChecked(t.name)}
                          className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 accent-brand-600"
                        />
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${t.color}`}>
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-extrabold text-slate-700">{t.label}</span>
                          <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-400">{t.desc}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="set-reminder">تذكير الرسوم قبل الاستحقاق (أيام)</label>
                    <input
                      id="set-reminder"
                      name="feeReminderDays"
                      type="number"
                      min={0}
                      max={30}
                      defaultValue={feeReminderDays}
                      className="input"
                      dir="ltr"
                    />
                    <p className="hint">عدد الأيام قبل تاريخ الاستحقاق لإرسال تذكير سداد الفواتير. القيمة 0 تعني بدون تذكير مسبق.</p>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 px-3.5 py-3 text-[11px] leading-relaxed text-slate-500">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    <span>
                      إشعارات SMS وWhatsApp تعمل عبر مزودي الخدمة عند ربط مفاتيح الـ API في بيئة الإنتاج. الإشعارات الداخلية تعمل دائماً في مركز الإشعارات وتطبيق الجوال.
                    </span>
                  </div>
                </div>
              </div>
            </StateForm>
          </div>
        </div>

        <div className="space-y-5">
          <div className="card card-pad">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                  <CreditCard className="h-4 w-4" />
                </span>
                <h2 className="section-title">الاشتراك الحالي</h2>
              </div>
              <span className={`badge ${status.classes}`}>{status.label}</span>
            </div>

            <div className="rounded-xl bg-gradient-to-l from-brand-600 to-brand-700 px-4 py-3.5 text-white">
              <p className="text-[11px] font-semibold text-brand-100">الباقة المفعلة</p>
              <p className="mt-0.5 text-lg font-black">{plan?.name ?? school.plan}</p>
              <p className="mt-0.5 text-[11px] text-brand-100">{plan?.price ? `${formatMoney(plan.price)} / ${plan.period}` : ""}</p>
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
                <dt className="font-semibold text-slate-500">المتبقي</dt>
                <dd className={`font-bold ${daysLeft !== null && daysLeft <= 30 ? "text-amber-600" : "text-slate-700"}`}>
                  {daysLeft === null ? "—" : daysLeft > 0 ? `${daysLeft} يوماً` : "انتهى الاشتراك"}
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

            <Link href="/reports" className="btn-secondary mt-4 w-full !text-xs">
              <CalendarClock className="h-3.5 w-3.5" />
              تقارير المدرسة
            </Link>
          </div>

          <div className="card card-pad">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                <Users className="h-4 w-4" />
              </span>
              <div>
                <h2 className="section-title">حد الباقة والاستخدام</h2>
                <p className="muted mt-0.5">سعة الطلاب المسموحة</p>
              </div>
            </div>
            <div className="flex items-end justify-between">
              <p className="text-2xl font-black text-slate-900">
                {studentsCount.toLocaleString("en-US")}
                <span className="text-sm font-bold text-slate-400"> / {school.maxStudents.toLocaleString("en-US")}</span>
              </p>
              <span className={`badge ${usage >= 90 ? "bg-rose-50 text-rose-700" : "bg-brand-50 text-brand-700"}`}>{usage}% مستخدم</span>
            </div>
            <ProgressBar value={usage} color={usage >= 90 ? "bg-rose-500" : "bg-brand-500"} height="h-2.5" className="mt-3" />
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-slate-50 px-2 py-2.5">
                <p className="text-base font-black text-slate-800">{teachersCount}</p>
                <p className="text-[10px] font-bold text-slate-500">معلم</p>
              </div>
              <div className="rounded-xl bg-slate-50 px-2 py-2.5">
                <p className="text-base font-black text-slate-800">{classesCount}</p>
                <p className="text-[10px] font-bold text-slate-500">فصل</p>
              </div>
              <div className="rounded-xl bg-slate-50 px-2 py-2.5">
                <p className="text-base font-black text-slate-800">{usersCount}</p>
                <p className="text-[10px] font-bold text-slate-500">حساب</p>
              </div>
            </div>
            {usage >= 90 && (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2.5 text-[11px] font-semibold leading-relaxed text-amber-700">
                اقتربتم من الحد الأقصى لعدد الطلاب في الباقة الحالية. للترقية تواصلوا مع إدارة المنصة.
              </p>
            )}
          </div>

          <div className="card card-pad">
            <h2 className="section-title">مميزات باقتكم</h2>
            <ul className="mt-3 space-y-2">
              {PLAN_FEATURE_MATRIX.filter((f) => {
                const val = (f as Record<string, unknown>)[school.plan];
                return val === true || typeof val === "string";
              }).map((f) => {
                const val = (f as Record<string, unknown>)[school.plan];
                return (
                  <li key={f.feature} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="flex items-center gap-2 font-semibold text-slate-600">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      {f.feature}
                    </span>
                    {typeof val === "string" && <span className="badge bg-slate-100 text-slate-600">{val}</span>}
                  </li>
                );
              })}
            </ul>
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-[10px] leading-relaxed text-slate-500">
              <Settings className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
              لتغيير الباقة أو تجديد الاشتراك يرجى التواصل مع إدارة منصة مدرستي الذكية.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
