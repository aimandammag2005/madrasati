import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, UserPlus, ShieldCheck, Info } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { createStudentAction, createParentAction } from "@/app/actions/students";
import { PageHeader } from "@/components/ui/PageHeader";
import { StateForm } from "@/components/forms/StateForm";
import { Alert } from "@/components/ui/Alert";

export const metadata: Metadata = { title: "إضافة طالب" };

export default async function NewStudentPage() {
  const user = await requireSchoolRole("SCHOOL_ADMIN");
  const schoolId = user.schoolId;

  const [classes, parents, counts] = await Promise.all([
    prisma.classRoom.findMany({
      where: { schoolId },
      orderBy: [{ gradeLevel: { order: "asc" } }, { name: "asc" }],
      include: { gradeLevel: true },
    }),
    prisma.parent.findMany({ where: { schoolId }, orderBy: { name: "asc" } }),
    prisma.student.count({ where: { schoolId } }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/students" className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-brand-600">
          <ArrowRight className="h-3.5 w-3.5" />
          العودة إلى الطلاب
        </Link>
        <PageHeader
          title="إضافة طالب جديد"
          subtitle="سجّل بيانات الطالب واربطه بالفصل الدراسي وولي الأمر، مع إمكانية إنشاء حساب بوابة للطالب"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card card-pad xl:col-span-2">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <UserPlus className="h-5 w-5" />
            </span>
            <div>
              <h2 className="section-title">بيانات الطالب</h2>
              <p className="muted mt-0.5">الحقول المعلّمة بـ * إلزامية</p>
            </div>
          </div>

          <StateForm action={createStudentAction} submitLabel="حفظ الطالب" pendingLabel="جارٍ حفظ الطالب...">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="name">اسم الطالب الكامل *</label>
                <input id="name" name="name" required className="input" placeholder="مثال: عبدالله محمد الحربي" />
              </div>
              <div>
                <label className="label" htmlFor="studentNo">رقم الطالب</label>
                <input id="studentNo" name="studentNo" className="input" placeholder={`اتركه فارغاً للتوليد التلقائي (${1001 + counts})`} dir="ltr" />
                <p className="hint">يجب أن يكون فريداً داخل المدرسة.</p>
              </div>
              <div>
                <label className="label" htmlFor="gender">الجنس</label>
                <select id="gender" name="gender" className="input" defaultValue="M">
                  <option value="M">ذكر</option>
                  <option value="F">أنثى</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="classRoomId">الصف / الشعبة</label>
                <select id="classRoomId" name="classRoomId" className="input" defaultValue="">
                  <option value="">— غير مسند —</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.gradeLevel.name} - {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="birthDate">تاريخ الميلاد</label>
                <input id="birthDate" name="birthDate" type="date" className="input" dir="ltr" />
              </div>
              <div>
                <label className="label" htmlFor="parentId">ولي الأمر المسجل</label>
                <select id="parentId" name="parentId" className="input" defaultValue="">
                  <option value="">— بدون ربط —</option>
                  {parents.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} {p.phone ? `— ${p.phone}` : ""}
                    </option>
                  ))}
                </select>
                <p className="hint">يمكنك إضافة ولي أمر جديد من البطاقة المجاورة.</p>
              </div>
              <div>
                <label className="label" htmlFor="guardianName">اسم ولي الأمر (بيانات الاتصال)</label>
                <input id="guardianName" name="guardianName" className="input" placeholder="يُستخدم إذا لم يكن هناك حساب مسجل" />
              </div>
              <div>
                <label className="label" htmlFor="guardianPhone">جوال ولي الأمر</label>
                <input id="guardianPhone" name="guardianPhone" className="input" placeholder="05xxxxxxxx" dir="ltr" />
              </div>
              <div>
                <label className="label" htmlFor="address">العنوان</label>
                <input id="address" name="address" className="input" placeholder="المدينة - الحي - الشارع" />
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
              <div className="mb-3 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-brand-600" />
                <p className="text-sm font-extrabold text-slate-700">حساب بوابة الطالب (اختياري)</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="portalEmail">البريد الإلكتروني</label>
                  <input id="portalEmail" name="portalEmail" type="email" className="input" placeholder="student@school.sa" dir="ltr" />
                </div>
                <div>
                  <label className="label" htmlFor="portalPassword">كلمة المرور المبدئية</label>
                  <input id="portalPassword" name="portalPassword" type="password" className="input" placeholder="6 أحرف على الأقل" dir="ltr" />
                  <p className="hint">مطلوبة عند إدخال بريد الطالب (6 أحرف على الأقل). يُنصح بتغييرها عند أول دخول.</p>
                </div>
              </div>
            </div>
          </StateForm>
        </div>

        <div className="space-y-5">
          <div className="card card-pad">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                <UserPlus className="h-5 w-5" />
              </span>
              <div>
                <h2 className="section-title">إضافة ولي أمر جديد</h2>
                <p className="muted mt-0.5">ينشئ حساب دخول لولي الأمر</p>
              </div>
            </div>
            <StateForm action={createParentAction} submitLabel="إنشاء حساب ولي الأمر" pendingLabel="جارٍ الإنشاء...">
              <div className="space-y-4">
                <div>
                  <label className="label" htmlFor="parent-name">الاسم الكامل *</label>
                  <input id="parent-name" name="name" required className="input" placeholder="مثال: أحمد محمد" />
                </div>
                <div>
                  <label className="label" htmlFor="parent-email">البريد الإلكتروني *</label>
                  <input id="parent-email" name="email" type="email" required className="input" placeholder="parent@school.sa" dir="ltr" />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="parent-phone">الجوال</label>
                    <input id="parent-phone" name="phone" className="input" placeholder="05xxxxxxxx" dir="ltr" />
                  </div>
                  <div>
                    <label className="label" htmlFor="parent-relation">صلة القرابة</label>
                    <select id="parent-relation" name="relation" className="input" defaultValue="الأب">
                      <option>الأب</option>
                      <option>الأم</option>
                      <option>وصي</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="parent-password">كلمة المرور المبدئية</label>
                  <input id="parent-password" name="password" type="password" required minLength={6} className="input" placeholder="6 أحرف على الأقل" dir="ltr" />
                  <p className="hint">مطلوبة (6 أحرف على الأقل). يستطيع ولي الأمر تغييرها من الملف الشخصي.</p>
                </div>
              </div>
            </StateForm>
          </div>

          <Alert tone="info">
            <p className="font-bold">ملاحظة</p>
            <p className="mt-1 text-xs font-medium leading-relaxed">
              بعد إنشاء حساب ولي الأمر، حدّث الصفحة ليظهر في قائمة «ولي الأمر المسجل» عند إضافة الطالب.
            </p>
          </Alert>
        </div>
      </div>
    </div>
  );
}
