import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, BookMarked, Bell, GraduationCap } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { createHomeworkAction } from "@/app/actions/homework";
import { PageHeader } from "@/components/ui/PageHeader";
import { StateForm } from "@/components/forms/StateForm";
import { EmptyState } from "@/components/ui/EmptyState";
import { Alert } from "@/components/ui/Alert";
import { classLabel } from "@/lib/utils";

export const metadata: Metadata = { title: "واجب جديد" };

function localDateISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default async function NewHomeworkPage({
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
        select: { classRoom: { select: { id: true, name: true, gradeLevel: { select: { name: true } } } } },
      });
      classes = slots.map((s) => s.classRoom);
    }
  }

  const [subjects, teachers] = await Promise.all([
    prisma.subject.findMany({ where: { schoolId }, orderBy: { name: "asc" } }),
    user.role === "SCHOOL_ADMIN"
      ? prisma.teacher.findMany({
          where: { schoolId },
          orderBy: { employeeNo: "asc" },
          include: { user: { select: { name: true } }, subject: { select: { name: true } } },
        })
      : Promise.resolve([]),
  ]);

  const defaultClassId = classes.find((c) => c.id === searchParams.classId)?.id ?? "";
  const defaultSubjectId = subjects.find((s) => s.id === searchParams.subjectId)?.id ?? "";

  return (
    <div className="space-y-6">
      <div>
        <Link href="/homework" className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-brand-600">
          <ArrowRight className="h-3.5 w-3.5" />
          العودة إلى الواجبات
        </Link>
        <PageHeader
          title="إضافة واجب جديد"
          subtitle="حدد الفصل والمادة وموعد التسليم، وسيصل إشعار تلقائي لطلاب الفصل وأولياء أمورهم"
        />
      </div>

      {classes.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<BookMarked className="h-7 w-7" />}
            title="لا توجد فصول متاحة لإضافة واجب"
            description={
              user.role === "TEACHER"
                ? "لم تُسند إليك حصص في الجدول الدراسي بعد. تواصل مع إدارة المدرسة."
                : "أضف الفصول الدراسية والمواد أولاً من صفحة الفصول والمواد."
            }
            action={user.role === "SCHOOL_ADMIN" ? <Link href="/academics" className="btn-primary">إعداد الفصول والمواد</Link> : undefined}
          />
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-3">
          <div className="card card-pad xl:col-span-2">
            <div className="mb-5 flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <BookMarked className="h-5 w-5" />
              </span>
              <div>
                <h2 className="section-title">تفاصيل الواجب</h2>
                <p className="muted mt-0.5">الحقول المعلّمة بـ * إلزامية</p>
              </div>
            </div>

            <StateForm action={createHomeworkAction} submitLabel="إضافة الواجب وإشعار الطلاب" pendingLabel="جارٍ إضافة الواجب..." resetOnSuccess={false}>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="hw-title">عنوان الواجب *</label>
                  <input id="hw-title" name="title" required className="input" placeholder="مثال: واجب الرياضيات — جمع الكسور" />
                </div>
                <div>
                  <label className="label" htmlFor="hw-subject">المادة الدراسية *</label>
                  <select id="hw-subject" name="subjectId" required className="input" defaultValue={defaultSubjectId}>
                    <option value="" disabled>اختر المادة...</option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="hw-class">الفصل الدراسي *</label>
                  <select id="hw-class" name="classRoomId" required className="input" defaultValue={defaultClassId}>
                    <option value="" disabled>اختر الفصل...</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{classLabel(c)}</option>
                    ))}
                  </select>
                </div>
                {user.role === "SCHOOL_ADMIN" && (
                  <div>
                    <label className="label" htmlFor="hw-teacher">المعلم المسؤول</label>
                    <select id="hw-teacher" name="teacherId" className="input" defaultValue="">
                      <option value="">— غير محدد —</option>
                      {teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.user.name}{t.subject?.name ? ` — ${t.subject.name}` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="label" htmlFor="hw-due">موعد التسليم *</label>
                  <input id="hw-due" name="dueDate" type="date" required className="input" defaultValue={localDateISO(3)} dir="ltr" />
                  <p className="hint">يُفضّل أن يكون الموعد بعد 2–7 أيام من تاريخ الإضافة.</p>
                </div>
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="hw-desc">وصف الواجب وتعليماته</label>
                  <textarea
                    id="hw-desc"
                    name="description"
                    rows={4}
                    className="input resize-none leading-relaxed"
                    placeholder="مثال: حل تمارين صفحة 45 و46 في كتاب النشاط، مع كتابة الخطوات كاملة..."
                  />
                </div>
              </div>
            </StateForm>
          </div>

          <div className="space-y-5">
            <div className="card card-pad">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                  <Bell className="h-4 w-4" />
                </span>
                <h2 className="section-title">إشعارات تلقائية</h2>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-500">
                فور حفظ الواجب يُرسل النظام إشعاراً بعنوان «أضيف واجب جديد» إلى:
              </p>
              <ul className="mt-3 space-y-2.5 text-xs text-slate-600">
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                  جميع طلاب الفصل الذين لديهم حسابات بوابة.
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                  أولياء أمور طلاب الفصل المسجلين.
                </li>
              </ul>
            </div>
            <Alert tone="info">
              <p className="text-xs leading-relaxed">
                يتضمن نص الإشعار عنوان الواجب، المادة، الفصل، وموعد التسليم، مع رابط مباشر لصفحة الواجبات.
              </p>
            </Alert>
            <div className="flex items-start gap-3 rounded-2xl bg-slate-50 px-4 py-3.5 text-[11px] leading-relaxed text-slate-500">
              <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              المعلم يستطيع إضافة واجبات لفصوله التي يدرّسها فقط، بينما مدير المدرسة يستطيع إضافة واجبات لأي فصل.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
