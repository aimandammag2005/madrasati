import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, GraduationCap, ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { createTeacherAction } from "@/app/actions/teachers";
import { PageHeader } from "@/components/ui/PageHeader";
import { StateForm } from "@/components/forms/StateForm";
import { Alert } from "@/components/ui/Alert";

export const metadata: Metadata = { title: "إضافة معلم" };

export default async function NewTeacherPage() {
  const user = await requireSchoolRole("SCHOOL_ADMIN");
  const schoolId = user.schoolId;

  const [subjects, counts] = await Promise.all([
    prisma.subject.findMany({ where: { schoolId }, orderBy: { name: "asc" } }),
    prisma.teacher.count({ where: { schoolId } }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/teachers" className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-brand-600">
          <ArrowRight className="h-3.5 w-3.5" />
          العودة إلى المعلمين
        </Link>
        <PageHeader
          title="إضافة معلم جديد"
          subtitle="أضف بيانات المعلم وأنشئ له حساب دخول للوصول إلى لوحة المعلم والصلاحيات التعليمية"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card card-pad xl:col-span-2">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <GraduationCap className="h-5 w-5" />
            </span>
            <div>
              <h2 className="section-title">البيانات الأساسية</h2>
              <p className="muted mt-0.5">الحقول المعلّمة بـ * إلزامية</p>
            </div>
          </div>

          <StateForm action={createTeacherAction} submitLabel="إضافة المعلم" pendingLabel="جارٍ إضافة المعلم..." resetOnSuccess={false}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="name">اسم المعلم الكامل *</label>
                <input id="name" name="name" required className="input" placeholder="مثال: سعيد عبدالله الغامدي" />
              </div>
              <div>
                <label className="label" htmlFor="email">البريد الإلكتروني (اسم المستخدم) *</label>
                <input id="email" name="email" type="email" required className="input" placeholder="teacher@school.sa" dir="ltr" />
                <p className="hint">يستخدمه المعلم لتسجيل الدخول للنظام والتطبيق.</p>
              </div>
              <div>
                <label className="label" htmlFor="phone">رقم الجوال</label>
                <input id="phone" name="phone" className="input" placeholder="05xxxxxxxx" dir="ltr" />
              </div>
              <div>
                <label className="label" htmlFor="subjectId">المادة الأساسية</label>
                <select id="subjectId" name="subjectId" className="input" defaultValue="">
                  <option value="">— غير محددة —</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}{s.code ? ` (${s.code})` : ""}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="qualification">المؤهل العلمي</label>
                <input id="qualification" name="qualification" className="input" placeholder="مثال: بكالوريوس رياضيات" />
              </div>
              <div>
                <label className="label" htmlFor="employeeNo">الرقم الوظيفي</label>
                <input id="employeeNo" name="employeeNo" className="input" placeholder={`اتركه فارغاً للتوليد التلقائي (T-${101 + counts})`} dir="ltr" />
              </div>
              <div>
                <label className="label" htmlFor="hireDate">تاريخ التعيين</label>
                <input id="hireDate" name="hireDate" type="date" className="input" dir="ltr" />
              </div>
              <div>
                <label className="label" htmlFor="salary">الراتب الشهري (ر.س)</label>
                <input id="salary" name="salary" type="number" min={0} step={100} className="input" placeholder="مثال: 6000" dir="ltr" />
                <p className="hint">اختياري — يظهر في التقارير المالية وبيانات المعلمين.</p>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
              <div className="mb-3 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-brand-600" />
                <p className="text-sm font-extrabold text-slate-700">حساب الدخول</p>
              </div>
              <div className="sm:max-w-sm">
                <label className="label" htmlFor="password">كلمة المرور المبدئية</label>
                <input id="password" name="password" type="password" required minLength={6} className="input" placeholder="6 أحرف على الأقل" dir="ltr" />
                <p className="hint">مطلوبة (6 أحرف على الأقل). يستطيع المعلم تغييرها من الملف الشخصي.</p>
              </div>
            </div>
          </StateForm>
        </div>

        <div className="space-y-5">
          <div className="card card-pad">
            <h2 className="section-title">ماذا يستطيع المعلم؟</h2>
            <ul className="mt-4 space-y-3 text-xs leading-relaxed text-slate-600">
              {[
                "عرض جدوله الدراسي الأسبوعي وحصص اليوم",
                "تسجيل الحضور والغياب لفصوله وإشعار أولياء الأمور",
                "إنشاء الاختبارات وإدخال ونشر الدرجات",
                "إضافة الواجبات وإشعار الطلاب وأولياء الأمور",
                "نشر الإعلانات ومتابعة تقارير فصوله",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <Alert tone="info">
            بعد إضافة المعلم يمكنك إسناد الحصص له من صفحة <Link href="/timetable" className="underline">الجدول الدراسي</Link>،
            وسيظهر تلقائياً في قوائم اختيار المعلمين عند إنشاء الاختبارات والواجبات.
          </Alert>
        </div>
      </div>
    </div>
  );
}
