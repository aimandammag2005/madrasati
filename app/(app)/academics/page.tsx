import type { Metadata } from "next";
import { Layers, BookOpen, GraduationCap, Users, Trash2, Plus, Building2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import {
  createGradeLevelAction,
  deleteGradeLevelAction,
  createClassAction,
  deleteClassAction,
  createSubjectAction,
  deleteSubjectAction,
} from "@/app/actions/academics";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StateForm } from "@/components/forms/StateForm";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";

export const metadata: Metadata = { title: "الفصول والمواد" };

export default async function AcademicsPage() {
  const user = await requireSchoolRole("SCHOOL_ADMIN");
  const schoolId = user.schoolId;

  const [grades, classes, subjects, studentsCount] = await Promise.all([
    prisma.gradeLevel.findMany({
      where: { schoolId },
      orderBy: { order: "asc" },
      include: { _count: { select: { classes: true } } },
    }),
    prisma.classRoom.findMany({
      where: { schoolId },
      orderBy: [{ gradeLevel: { order: "asc" } }, { name: "asc" }],
      include: {
        gradeLevel: true,
        _count: { select: { students: true, timetable: true } },
      },
    }),
    prisma.subject.findMany({
      where: { schoolId },
      orderBy: { name: "asc" },
      include: {
        _count: { select: { teachers: true, timetable: true, exams: true, homework: true } },
      },
    }),
    prisma.student.count({ where: { schoolId } }),
  ]);

  const gradeStats = grades.map((g) => {
    const gClasses = classes.filter((c) => c.gradeLevelId === g.id);
    const students = gClasses.reduce((sum, c) => sum + c._count.students, 0);
    return { ...g, students };
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="الفصول والمواد الدراسية"
        subtitle="هيكل المدرسة التعليمي: المراحل والصفوف، الشعب والفصول، والمواد الدراسية"
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="المراحل والصفوف" value={grades.length.toLocaleString("en-US")} hint="صفوف دراسية معتمدة" icon={<Layers className="h-5 w-5" />} tone="brand" />
        <StatCard title="الفصول (الشعب)" value={classes.length.toLocaleString("en-US")} hint="شعبة دراسية" icon={<Building2 className="h-5 w-5" />} tone="sky" />
        <StatCard title="المواد الدراسية" value={subjects.length.toLocaleString("en-US")} hint="مادة معتمدة" icon={<BookOpen className="h-5 w-5" />} tone="violet" />
        <StatCard title="الطلاب" value={studentsCount.toLocaleString("en-US")} hint="طالب موزعون على الفصول" icon={<Users className="h-5 w-5" />} tone="amber" />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* المراحل والصفوف */}
        <div className="card card-pad">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <Layers className="h-5 w-5" />
            </span>
            <div>
              <h2 className="section-title">المراحل والصفوف</h2>
              <p className="muted mt-0.5">{grades.length} صفاً دراسياً</p>
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {gradeStats.length === 0 && (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-400">
                لم تُضف صفوفاً دراسية بعد. ابدأ بإضافة الصف الأول الابتدائي مثلاً.
              </p>
            )}
            {gradeStats.map((g) => (
              <div key={g.id} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                <div className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-lg bg-white text-brand-700 shadow-sm ring-1 ring-slate-100">
                  <span className="text-xs font-black leading-none">{g.order}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-extrabold text-slate-700">{g.name}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {g._count.classes} شعبة · {g.students} طالب
                  </p>
                </div>
                <form action={deleteGradeLevelAction}>
                  <input type="hidden" name="gradeLevelId" value={g.id} />
                  <ConfirmSubmit
                    message={
                      g._count.classes > 0
                        ? `لا يمكن حذف ${g.name} لارتباط ${g._count.classes} شعبة به. احذف الشعب الفارغة أولاً.`
                        : `سيتم حذف ${g.name}. هل أنت متأكد؟`
                    }
                    className="text-slate-400 hover:text-rose-600"
                    title={g._count.classes > 0 ? "لا يمكن الحذف لوجود شعب" : "حذف الصف"}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </ConfirmSubmit>
                </form>
              </div>
            ))}
          </div>

          <div className="mt-5 border-t border-slate-100 pt-5">
            <p className="mb-3 text-xs font-extrabold text-slate-600">إضافة صف / مرحلة جديدة</p>
            <StateForm action={createGradeLevelAction} submitLabel="إضافة الصف" pendingLabel="جارٍ الإضافة...">
              <div className="space-y-3">
                <div>
                  <label className="label" htmlFor="grade-name">اسم الصف / المرحلة *</label>
                  <input id="grade-name" name="name" required className="input" placeholder="مثال: الصف الأول الابتدائي" />
                </div>
                <div>
                  <label className="label" htmlFor="grade-order">الترتيب</label>
                  <input id="grade-order" name="order" type="number" min={1} className="input" placeholder="تلقائي" dir="ltr" />
                </div>
              </div>
            </StateForm>
          </div>
        </div>

        {/* الفصول */}
        <div className="card card-pad">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <Building2 className="h-5 w-5" />
            </span>
            <div>
              <h2 className="section-title">الفصول (الشعب)</h2>
              <p className="muted mt-0.5">{classes.length} شعبة دراسية</p>
            </div>
          </div>

          <div className="mt-4 max-h-96 space-y-2.5 overflow-y-auto pl-1">
            {classes.length === 0 && (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-400">
                لا توجد شعب. أضف الصفوف أولاً ثم أنشئ الشعب.
              </p>
            )}
            {classes.map((c) => (
              <div key={c.id} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-sky-700 shadow-sm ring-1 ring-slate-100">
                  <GraduationCap className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-extrabold text-slate-700">{c.gradeLevel.name} - {c.name}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {c._count.students}/{c.capacity} طالب · {c._count.timetable} حصة
                  </p>
                </div>
                <form action={deleteClassAction}>
                  <input type="hidden" name="classId" value={c.id} />
                  <ConfirmSubmit
                    message={
                      c._count.students > 0
                        ? `لا يمكن حذف الشعبة لوجود ${c._count.students} طالباً مسجلاً بها. انقل الطلاب أولاً.`
                        : `سيتم حذف الشعبة ${c.gradeLevel.name} - ${c.name}. هل أنت متأكد؟`
                    }
                    className="text-slate-400 hover:text-rose-600"
                    title={c._count.students > 0 ? "لا يمكن الحذف لوجود طلاب" : "حذف الشعبة"}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </ConfirmSubmit>
                </form>
              </div>
            ))}
          </div>

          <div className="mt-5 border-t border-slate-100 pt-5">
            <p className="mb-3 text-xs font-extrabold text-slate-600">إضافة شعبة / فصل جديد</p>
            <StateForm action={createClassAction} submitLabel="إضافة الشعبة" pendingLabel="جارٍ الإضافة...">
              <div className="space-y-3">
                <div>
                  <label className="label" htmlFor="class-grade">الصف الدراسي *</label>
                  <select id="class-grade" name="gradeLevelId" required className="input" defaultValue="">
                    <option value="" disabled>اختر الصف...</option>
                    {grades.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label" htmlFor="class-name">اسم الشعبة *</label>
                    <input id="class-name" name="name" required className="input" placeholder="مثال: أ" />
                  </div>
                  <div>
                    <label className="label" htmlFor="class-cap">السعة</label>
                    <input id="class-cap" name="capacity" type="number" min={1} max={100} defaultValue={30} className="input" dir="ltr" />
                  </div>
                </div>
              </div>
            </StateForm>
          </div>
        </div>

        {/* المواد */}
        <div className="card card-pad">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <BookOpen className="h-5 w-5" />
            </span>
            <div>
              <h2 className="section-title">المواد الدراسية</h2>
              <p className="muted mt-0.5">{subjects.length} مادة معتمدة</p>
            </div>
          </div>

          <div className="mt-4 max-h-96 space-y-2.5 overflow-y-auto pl-1">
            {subjects.length === 0 && (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-400">
                لم تُضف مواد دراسية بعد.
              </p>
            )}
            {subjects.map((s) => {
              const used = s._count.teachers + s._count.timetable + s._count.exams + s._count.homework;
              return (
                <div key={s.id} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                  <div className="flex h-9 min-w-9 items-center justify-center rounded-lg bg-white px-2 text-[10px] font-black tracking-wider text-violet-700 shadow-sm ring-1 ring-slate-100" dir="ltr">
                    {s.code ?? "—"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-extrabold text-slate-700">{s.name}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {s._count.teachers} معلم · {s._count.exams} اختبار · {s._count.homework} واجب
                    </p>
                  </div>
                  <form action={deleteSubjectAction}>
                    <input type="hidden" name="subjectId" value={s.id} />
                    <ConfirmSubmit
                      message={used > 0 ? "لا يمكن حذف مادة مرتبطة بمعلمين أو حصص أو اختبارات أو واجبات." : `سيتم حذف مادة ${s.name}. هل أنت متأكد؟`}
                      className="text-slate-400 hover:text-rose-600"
                      title={used > 0 ? "المادة مستخدمة ولا يمكن حذفها" : "حذف المادة"}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </ConfirmSubmit>
                  </form>
                </div>
              );
            })}
          </div>

          <div className="mt-5 border-t border-slate-100 pt-5">
            <p className="mb-3 text-xs font-extrabold text-slate-600">إضافة مادة دراسية</p>
            <StateForm action={createSubjectAction} submitLabel="إضافة المادة" pendingLabel="جارٍ الإضافة...">
              <div className="space-y-3">
                <div>
                  <label className="label" htmlFor="subject-name">اسم المادة *</label>
                  <input id="subject-name" name="name" required className="input" placeholder="مثال: الرياضيات" />
                </div>
                <div>
                  <label className="label" htmlFor="subject-code">الرمز</label>
                  <input id="subject-code" name="code" className="input" placeholder="MATH" dir="ltr" />
                </div>
              </div>
            </StateForm>
          </div>
        </div>
      </div>

      <div className="card card-pad">
        <div className="flex items-start gap-3">
          <Plus className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
          <div>
            <p className="text-sm font-extrabold text-slate-700">الخطوات التالية بعد إعداد الهيكل التعليمي</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              بعد إضافة الصفوف والشعب والمواد، انتقل إلى
              <span className="font-bold text-slate-700"> الطلاب </span>
              لتوزيع الطلاب على الشعب، ثم
              <span className="font-bold text-slate-700"> الجدول الدراسي </span>
              لإسناد الحصص للمعلمين، وبعدها يمكن للمعلمين تسجيل الحضور وإدخال الدرجات وإضافة الواجبات.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
