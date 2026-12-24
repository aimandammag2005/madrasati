import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, BookOpen, CalendarDays, GraduationCap, Info } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { createExamAction } from "@/app/actions/exams";
import { PageHeader } from "@/components/ui/PageHeader";
import { StateForm } from "@/components/forms/StateForm";
import { EmptyState } from "@/components/ui/EmptyState";
import { Alert } from "@/components/ui/Alert";
import { EXAM_TYPES } from "@/lib/constants";
import { classLabel } from "@/lib/utils";

export const metadata: Metadata = { title: "اختبار جديد" };

function localDateISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default async function NewExamPage({
  searchParams,
}: {
  searchParams: { classId?: string; subjectId?: string };
}) {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "TEACHER");
  const schoolId = user.schoolId;

  let classes: { id: string; name: string; gradeLevel: { name: string } }[] = [];
  if (user.role === "SCHOOL_ADMIN") {
    classes = await prisma.classRoom.findMany({
      where: { schoolId },
      orderBy: [{ gradeLevel: { order: "asc" } }, { name: "asc" }],
      select: { id: true, name: true, gradeLevel: { select: { name: true } } },
    });
  } else {
    const teacher = await prisma.teacher.findUnique({ where: { userId: user.id } });
    if (teacher) {
      const slots = await prisma.timetableSlot.findMany({
        where: { schoolId, teacherId: teacher.id },
        distinct: ["classRoomId"],
        select: {
          classRoom: { select: { id: true, name: true, gradeLevel: { select: { name: true } } } },
        },
      });
      classes = slots.map((s) => s.classRoom);
    }
  }

  const subjects = await prisma.subject.findMany({ where: { schoolId }, orderBy: { name: "asc" } });
  const defaultClassId = classes.find((c) => c.id === searchParams.classId)?.id ?? classes[0]?.id ?? "";
  const defaultSubjectId = subjects.find((s) => s.id === searchParams.subjectId)?.id ?? "";

  return (
    <div className="space-y-6">
      <div>
        <Link href="/exams" className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-brand-600">
          <ArrowRight className="h-3.5 w-3.5" />
          العودة إلى الاختبارات
        </Link>
        <PageHeader
          title="إنشاء اختبار جديد"
          subtitle="حدد الفصل والمادة والنوع والتاريخ والدرجة الكاملة، ثم أدخل درجات الطلاب من صفحة الاختبار"
        />
      </div>

      {classes.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<BookOpen className="h-7 w-7" />}
            title="لا توجد فصول متاحة لإنشاء اختبار"
            description={
              user.role === "TEACHER"
                ? "لم تُسند إليك حصص في الجدول الدراسي بعد. تواصل مع إدارة المدرسة."
                : "أضف الفصول الدراسية والمواد أولاً من صفحة الفصول والمواد."
            }
            action={
              user.role === "SCHOOL_ADMIN" ? (
                <Link href="/academics" className="btn-primary">إعداد الفصول والمواد</Link>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-3">
          <div className="card card-pad xl:col-span-2">
            <div className="mb-5 flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <BookOpen className="h-5 w-5" />
              </span>
              <div>
                <h2 className="section-title">بيانات الاختبار</h2>
                <p className="muted mt-0.5">جميع الحقول التالية مطلوبة</p>
              </div>
            </div>

            <StateForm action={createExamAction} submitLabel="إنشاء الاختبار وإدخال الدرجات" pendingLabel="جارٍ إنشاء الاختبار..." resetOnSuccess={false}>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="exam-title">عنوان الاختبار *</label>
                  <input id="exam-title" name="title" required className="input" placeholder="مثال: اختبار منتصف الفصل — الرياضيات" />
                </div>
                <div>
                  <label className="label" htmlFor="exam-subject">المادة الدراسية *</label>
                  <select id="exam-subject" name="subjectId" required className="input" defaultValue={defaultSubjectId}>
                    <option value="" disabled>اختر المادة...</option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="exam-class">الفصل الدراسي *</label>
                  <select id="exam-class" name="classRoomId" required className="input" defaultValue={defaultClassId}>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{classLabel(c)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="exam-type">نوع الاختبار *</label>
                  <select id="exam-type" name="type" required className="input" defaultValue="QUIZ">
                    {Object.entries(EXAM_TYPES).map(([code, label]) => (
                      <option key={code} value={code}>{label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="exam-date">تاريخ الاختبار *</label>
                  <input id="exam-date" name="date" type="date" required className="input" defaultValue={localDateISO(7)} dir="ltr" />
                </div>
                <div>
                  <label className="label" htmlFor="exam-max">الدرجة الكاملة *</label>
                  <input id="exam-max" name="maxScore" type="number" required min={1} max={1000} step={1} defaultValue={100} className="input" dir="ltr" />
                  <p className="hint">مثال: 100 للاختبارات الرئيسية أو 50 للاختبارات القصيرة.</p>
                </div>
              </div>
            </StateForm>
          </div>

          <div className="space-y-5">
            <div className="card card-pad">
              <h2 className="section-title">خطوات إدارة الاختبار</h2>
              <ol className="mt-4 space-y-4">
                {[
                  { icon: BookOpen, title: "إنشاء الاختبار", desc: "حدد الفصل والمادة والنوع والتاريخ والدرجة الكاملة." },
                  { icon: GraduationCap, title: "إدخال الدرجات", desc: "أدخل درجات الطلاب من صفحة الاختبار، ويمكن تعديلها قبل النشر." },
                  { icon: CalendarDays, title: "نشر النتيجة", desc: "عند النشر تظهر الدرجات للطلاب وأولياء الأمور وتُرسل إشعارات تلقائية." },
                ].map((step, i) => {
                  const Icon = step.icon;
                  return (
                    <li key={step.title} className="flex items-start gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-xs font-extrabold text-slate-700">{i + 1}. {step.title}</p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">{step.desc}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
            <Alert tone="info">
              <p className="text-xs leading-relaxed">
                الطلاب غير المسجلين في الفصل لن يظهروا في كشف الدرجات. يمكنك إدخال الدرجات لاحقاً على دفعات قبل نشر النتيجة.
              </p>
            </Alert>
          </div>
        </div>
      )}
    </div>
  );
}
