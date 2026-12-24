import Link from "next/link";
import type { Metadata } from "next";
import {
  CalendarDays,
  Clock,
  Layers,
  Users,
  GraduationCap,
  Copy,
  Pencil,
  Plus,
  Info,
  School,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { saveTimetableSlotAction, copyTimetableDayAction } from "@/app/actions/timetable";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Avatar } from "@/components/ui/Avatar";
import { Alert } from "@/components/ui/Alert";
import { StateForm } from "@/components/forms/StateForm";
import { TimetableGrid, type TimetableSlotView } from "@/components/timetable/TimetableGrid";
import { DAYS } from "@/lib/constants";
import { classLabel } from "@/lib/utils";

export const metadata: Metadata = { title: "الجدول الدراسي" };

const slotsInclude = {
  subject: { select: { name: true } },
  teacher: { include: { user: { select: { name: true } } } },
} as const;

const slotOrder = [{ dayOfWeek: "asc" as const }, { period: "asc" as const }];

export default async function TimetablePage({
  searchParams,
}: {
  searchParams: { classId?: string; slotId?: string };
}) {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "TEACHER", "STUDENT", "PARENT");
  const schoolId = user.schoolId;
  const now = new Date();
  const today = now.getDay();

  // ───────────────────────── مدير المدرسة ─────────────────────────
  if (user.role === "SCHOOL_ADMIN") {
    const [classes, subjects, teachers] = await Promise.all([
      prisma.classRoom.findMany({
        where: { schoolId },
        orderBy: [{ gradeLevel: { order: "asc" } }, { name: "asc" }],
        include: { gradeLevel: true, _count: { select: { timetable: true } } },
      }),
      prisma.subject.findMany({ where: { schoolId }, orderBy: { name: "asc" } }),
      prisma.teacher.findMany({
        where: { schoolId },
        orderBy: { employeeNo: "asc" },
        include: { user: { select: { name: true } }, subject: { select: { name: true } } },
      }),
    ]);

    const selectedClass = classes.find((c) => c.id === searchParams.classId) ?? classes[0] ?? null;
    const slots = selectedClass
      ? await prisma.timetableSlot.findMany({
          where: { schoolId, classRoomId: selectedClass.id },
          orderBy: slotOrder,
          include: slotsInclude,
        })
      : [];
    const editingSlot = searchParams.slotId ? slots.find((s) => s.id === searchParams.slotId) ?? null : null;
    const totalSlots = classes.reduce((sum, c) => sum + c._count.timetable, 0);

    if (classes.length === 0) {
      return (
        <div className="space-y-6">
          <PageHeader title="الجدول الدراسي" subtitle="بناء وتوزيع الحصص الأسبوعية على الفصول والمعلمين" />
          <div className="card">
            <EmptyState
              icon={<Layers className="h-7 w-7" />}
              title="لا توجد فصول دراسية بعد"
              description="أضف الصفوف والشعب والمواد الدراسية أولاً من صفحة الفصول والمواد، ثم عد لبناء الجدول الدراسي."
              action={
                <Link href="/academics" className="btn-primary">
                  <Layers className="h-4 w-4" />
                  إعداد الفصول والمواد
                </Link>
              }
            />
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <PageHeader
          title="الجدول الدراسي"
          subtitle="بناء وتوزيع الحصص الأسبوعية على الفصول والمعلمين مع منع تعارض المعلمين"
        />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard title="الفصول" value={classes.length.toLocaleString("en-US")} hint={`${classes.filter((c) => c._count.timetable > 0).length} فصل لديه جدول`} icon={<School className="h-5 w-5" />} tone="brand" />
          <StatCard title="إجمالي الحصص" value={totalSlots.toLocaleString("en-US")} hint="حصة أسبوعية موزعة" icon={<CalendarDays className="h-5 w-5" />} tone="sky" />
          <StatCard title="المعلمون" value={teachers.length.toLocaleString("en-US")} hint="متاحون للإسناد" icon={<GraduationCap className="h-5 w-5" />} tone="violet" />
          <StatCard title="حصص الفصل الحالي" value={slots.length.toLocaleString("en-US")} hint={selectedClass ? classLabel(selectedClass) : "—"} icon={<Clock className="h-5 w-5" />} tone="amber" />
        </div>

        {/* اختيار الفصل */}
        <div className="card card-pad">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="section-title">اختر الفصل الدراسي</h2>
            <span className="text-[11px] font-semibold text-slate-400">{classes.length} فصلاً</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {classes.map((c) => {
              const active = selectedClass?.id === c.id;
              return (
                <Link
                  key={c.id}
                  href={`/timetable?classId=${c.id}`}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    active
                      ? "border-brand-500 bg-brand-50 text-brand-700 ring-2 ring-brand-100"
                      : "border-slate-200 bg-white text-slate-600 hover:border-brand-200 hover:bg-slate-50"
                  }`}
                >
                  {classLabel(c)}
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${active ? "bg-brand-100 text-brand-700" : "bg-slate-100 text-slate-500"}`}>
                    {c._count.timetable}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="grid gap-6 xl:grid-cols-3">
          <div className="space-y-6 xl:col-span-2">
            <div className="card card-pad">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="section-title">الجدول الأسبوعي — {selectedClass ? classLabel(selectedClass) : ""}</h2>
                  <p className="muted mt-0.5">من الأحد إلى الخميس · {slots.length} حصة</p>
                </div>
                <span className="badge bg-slate-100 text-slate-600">سعة الفصل {selectedClass?.capacity ?? 30} طالب</span>
              </div>
              <TimetableGrid
                slots={slots as TimetableSlotView[]}
                editable
                classId={selectedClass?.id}
                editingSlotId={editingSlot?.id}
              />
            </div>

            <div className="card card-pad">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                  <Info className="h-4 w-4" />
                </span>
                <div className="text-xs leading-relaxed text-slate-500">
                  <p className="font-extrabold text-slate-700">ضوابط الجدول تلقائية</p>
                  <p className="mt-1">
                    يمنع النظام جدولة معلم في حصتين متزامنتين، أو جدولة أكثر من حصة لنفس الفصل في نفس اليوم والحصة.
                    أوقات الحصص المقترحة: الحصة 1 (07:30–08:15)، الحصة 2 (08:20–09:05)، الحصة 3 (09:20–10:05)، الحصة 4 (10:10–10:55)، الحصة 5 (11:05–11:50).
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-5">
            <div id="slot-form" className="card card-pad scroll-mt-24">
              <div className="mb-4 flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  {editingSlot ? <Pencil className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
                </span>
                <div>
                  <h2 className="section-title">{editingSlot ? "تعديل الحصة" : "إضافة حصة"}</h2>
                  <p className="muted mt-0.5">{selectedClass ? classLabel(selectedClass) : ""}</p>
                </div>
              </div>

              {editingSlot && (
                <Alert tone="info" className="mb-4 !text-xs">
                  تعدّل الآن: <strong>{editingSlot.subject.name}</strong> — {DAYS[editingSlot.dayOfWeek]} الحصة {editingSlot.period}.
                  <Link href={`/timetable?classId=${selectedClass?.id}`} className="mr-1 underline">إلغاء التعديل</Link>
                </Alert>
              )}

              <StateForm
                key={editingSlot?.id ?? `new-${selectedClass?.id}`}
                action={saveTimetableSlotAction}
                submitLabel={editingSlot ? "تحديث الحصة" : "إضافة الحصة"}
                pendingLabel="جارٍ الحفظ..."
                resetOnSuccess={!editingSlot}
              >
                {editingSlot && <input type="hidden" name="slotId" value={editingSlot.id} />}
                <div className="space-y-3.5">
                  <div>
                    <label className="label" htmlFor="slot-class">الفصل *</label>
                    <select id="slot-class" name="classRoomId" required className="input" defaultValue={selectedClass?.id ?? ""}>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>{classLabel(c)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="slot-subject">المادة *</label>
                    <select id="slot-subject" name="subjectId" required className="input" defaultValue={editingSlot?.subjectId ?? ""}>
                      <option value="" disabled>اختر المادة...</option>
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="slot-teacher">المعلم</label>
                    <select id="slot-teacher" name="teacherId" className="input" defaultValue={editingSlot?.teacherId ?? ""}>
                      <option value="">— بدون معلم —</option>
                      {teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.user.name}{t.subject?.name ? ` — ${t.subject.name}` : ""}
                        </option>
                      ))}
                    </select>
                    <p className="hint">اختر المعلم المسؤول عن الحصة (يمكن تركه فارغاً).</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="label" htmlFor="slot-day">اليوم *</label>
                      <select id="slot-day" name="dayOfWeek" required className="input" defaultValue={editingSlot?.dayOfWeek ?? 0}>
                        {[0, 1, 2, 3, 4].map((d) => (
                          <option key={d} value={d}>{DAYS[d]}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label" htmlFor="slot-period">الحصة *</label>
                      <select id="slot-period" name="period" required className="input" defaultValue={editingSlot?.period ?? 1}>
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((p) => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="label" htmlFor="slot-start">من *</label>
                      <input id="slot-start" name="startTime" type="time" required className="input" defaultValue={editingSlot?.startTime ?? "07:30"} dir="ltr" />
                    </div>
                    <div>
                      <label className="label" htmlFor="slot-end">إلى *</label>
                      <input id="slot-end" name="endTime" type="time" required className="input" defaultValue={editingSlot?.endTime ?? "08:15"} dir="ltr" />
                    </div>
                  </div>
                </div>
              </StateForm>
            </div>

            <div className="card card-pad">
              <div className="mb-4 flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                  <Copy className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="section-title">نسخ يوم إلى يوم آخر</h2>
                  <p className="muted mt-0.5">نسخ حصص يوم كامل دفعة واحدة</p>
                </div>
              </div>
              <StateForm action={copyTimetableDayAction} submitLabel="نسخ الحصص" pendingLabel="جارٍ النسخ...">
                <input type="hidden" name="classRoomId" value={selectedClass?.id ?? ""} />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label" htmlFor="copy-from">من يوم</label>
                    <select id="copy-from" name="fromDay" className="input" defaultValue={0}>
                      {[0, 1, 2, 3, 4].map((d) => (
                        <option key={d} value={d}>{DAYS[d]}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="copy-to">إلى يوم</label>
                    <select id="copy-to" name="toDay" className="input" defaultValue={1}>
                      {[0, 1, 2, 3, 4].map((d) => (
                        <option key={d} value={d}>{DAYS[d]}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="hint mt-2">يتم تخطي الحصص المتعارضة مع جدول المعلم أو حصص اليوم الهدف.</p>
              </StateForm>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ───────────────────────── بقية الأدوار (عرض فقط) ─────────────────────────
  if (user.role === "TEACHER") {
    const teacher = await prisma.teacher.findUnique({
      where: { userId: user.id },
      include: { subject: true },
    });
    if (!teacher) {
      return (
        <div className="space-y-6">
          <PageHeader title="جدولي الدراسي" subtitle="توزيع حصصك الأسبوعي" />
          <div className="card">
            <EmptyState
              icon={<GraduationCap className="h-7 w-7" />}
              title="لم يتم ربط حسابك بملف معلم"
              description="يرجى التواصل مع إدارة المدرسة لربط حسابك بملف المعلم الخاص بك."
            />
          </div>
        </div>
      );
    }

    const slots = await prisma.timetableSlot.findMany({
      where: { schoolId, teacherId: teacher.id },
      orderBy: slotOrder,
      include: { ...slotsInclude, classRoom: { include: { gradeLevel: true } } },
    });
    const classIds = new Set(slots.map((s) => s.classRoomId));
    const todaySlots = slots.filter((s) => s.dayOfWeek === today);

    return (
      <div className="space-y-6">
        <PageHeader
          title="جدولي الدراسي"
          subtitle={`${user.name} · ${teacher.subject?.name ?? "معلم"} · ${classIds.size} فصلاً · ${slots.length} حصة أسبوعياً`}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard title="حصص اليوم" value={todaySlots.length.toLocaleString("en-US")} hint={`${DAYS[today] ?? ""}${todaySlots[0] ? ` — أول حصة ${todaySlots[0].startTime}` : ""}`} icon={<Clock className="h-5 w-5" />} tone="brand" />
          <StatCard title="الحصص الأسبوعية" value={slots.length.toLocaleString("en-US")} hint="موزعة من الأحد إلى الخميس" icon={<CalendarDays className="h-5 w-5" />} tone="sky" />
          <StatCard title="الفصول التي تدرّسها" value={classIds.size.toLocaleString("en-US")} hint="شعب مختلفة خلال الأسبوع" icon={<Users className="h-5 w-5" />} tone="violet" />
        </div>
        <div className="card card-pad">
          <div className="mb-4">
            <h2 className="section-title">الجدول الأسبوعي</h2>
            <p className="muted mt-0.5">جميع حصصك موزعة على أيام الأسبوع</p>
          </div>
          <TimetableGrid slots={slots as unknown as TimetableSlotView[]} />
        </div>
        <div className="card overflow-hidden">
          <div className="px-5 pt-5">
            <h2 className="section-title">حصص اليوم — {DAYS[today] ?? ""}</h2>
            <p className="muted mt-0.5">اضغط «تسجيل الحضور» للانتقال مباشرة إلى فصل الحصة</p>
          </div>
          <div className="table-scroll mt-4">
            <table className="data-table">
              <thead>
                <tr>
                  <th>الحصة</th>
                  <th>الوقت</th>
                  <th>المادة</th>
                  <th>الفصل</th>
                  <th>إجراء</th>
                </tr>
              </thead>
              <tbody>
                {todaySlots.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-slate-400">لا توجد حصص مجدولة اليوم.</td>
                  </tr>
                )}
                {todaySlots.map((s) => (
                  <tr key={s.id}>
                    <td className="text-xs font-extrabold text-slate-700">الحصة {s.period}</td>
                    <td className="text-xs font-semibold text-slate-500" dir="ltr">{s.startTime} – {s.endTime}</td>
                    <td className="text-xs text-slate-600">{s.subject.name}</td>
                    <td className="text-xs text-slate-600">{classLabel(s.classRoom)}</td>
                    <td>
                      <Link href={`/attendance?classId=${s.classRoomId}`} className="text-[11px] font-bold text-brand-600 hover:underline">
                        تسجيل الحضور
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (user.role === "STUDENT") {
    const student = await prisma.student.findUnique({
      where: { userId: user.id },
      include: { classRoom: { include: { gradeLevel: true } } },
    });
    if (!student || !student.classRoom) {
      return (
        <div className="space-y-6">
          <PageHeader title="جدولي الدراسي" subtitle="الجدول الأسبوعي لصفك" />
          <div className="card">
            <EmptyState
              icon={<CalendarDays className="h-7 w-7" />}
              title="لم يتم إسنادك إلى فصل دراسي بعد"
              description="يرجى التواصل مع إدارة المدرسة لتحديث بياناتك الدراسية."
            />
          </div>
        </div>
      );
    }
    const slots = await prisma.timetableSlot.findMany({
      where: { schoolId, classRoomId: student.classRoom.id },
      orderBy: slotOrder,
      include: slotsInclude,
    });
    const todaySlots = slots.filter((s) => s.dayOfWeek === today);
    const subjectsCount = new Set(slots.map((s) => s.subjectId)).size;

    return (
      <div className="space-y-6">
        <PageHeader title="جدولي الدراسي" subtitle={`${classLabel(student.classRoom)} · ${student.name}`} />
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard title="حصص اليوم" value={todaySlots.length.toLocaleString("en-US")} hint={DAYS[today] ?? ""} icon={<Clock className="h-5 w-5" />} tone="brand" />
          <StatCard title="الحصص الأسبوعية" value={slots.length.toLocaleString("en-US")} hint="من الأحد إلى الخميس" icon={<CalendarDays className="h-5 w-5" />} tone="sky" />
          <StatCard title="المواد الدراسية" value={subjectsCount.toLocaleString("en-US")} hint="مواد تدرسها هذا الفصل" icon={<Layers className="h-5 w-5" />} tone="violet" />
        </div>
        {todaySlots.length > 0 && (
          <div className="card card-pad">
            <h2 className="section-title">حصص اليوم — {DAYS[today]}</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {todaySlots.map((s) => (
                <div key={s.id} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-brand-50/40 p-3.5">
                  <div className="flex h-12 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
                    <span className="text-[10px] font-bold text-slate-400">الحصة {s.period}</span>
                    <span className="text-[11px] font-extrabold text-brand-700" dir="ltr">{s.startTime}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold text-slate-800">{s.subject.name}</p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">{s.teacher?.user.name ?? "المعلم"} · حتى {s.endTime}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="card card-pad">
          <div className="mb-4">
            <h2 className="section-title">الجدول الأسبوعي</h2>
            <p className="muted mt-0.5">{classLabel(student.classRoom)}</p>
          </div>
          <TimetableGrid slots={slots as TimetableSlotView[]} />
        </div>
      </div>
    );
  }

  // PARENT
  const parent = await prisma.parent.findUnique({
    where: { userId: user.id },
    include: {
      students: {
        orderBy: { name: "asc" },
        include: { classRoom: { include: { gradeLevel: true } } },
      },
    },
  });

  const classIds = Array.from(
    new Set(parent?.students.map((s) => s.classRoomId).filter((id): id is string => Boolean(id)) ?? [])
  );
  const allSlots = classIds.length
    ? await prisma.timetableSlot.findMany({
        where: { schoolId, classRoomId: { in: classIds } },
        orderBy: slotOrder,
        include: slotsInclude,
      })
    : [];

  return (
    <div className="space-y-6">
      <PageHeader title="الجداول الدراسية لأبنائك" subtitle={`${user.schoolName} · ${parent?.students.length ?? 0} أبناء`} />
      {(!parent || parent.students.length === 0) && (
        <div className="card">
          <EmptyState
            icon={<Users className="h-7 w-7" />}
            title="لا يوجد أبناء مرتبطون بحسابك"
            description="يرجى التواصل مع إدارة المدرسة لربط حسابك بأبنائك."
          />
        </div>
      )}
      {parent?.students.map((child) => {
        const childSlots = child.classRoomId ? allSlots.filter((s) => s.classRoomId === child.classRoomId) : [];
        return (
          <div key={child.id} className="card card-pad">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Avatar name={child.name} size="md" />
                <div>
                  <h2 className="text-base font-extrabold text-slate-800">{child.name}</h2>
                  <p className="mt-0.5 text-xs text-slate-400">{child.classRoom ? classLabel(child.classRoom) : "غير مسند لصف"}</p>
                </div>
              </div>
              <span className="badge bg-brand-50 text-brand-700">{childSlots.filter((s) => s.dayOfWeek === today).length} حصة اليوم</span>
            </div>
            {child.classRoomId ? (
              <TimetableGrid slots={childSlots as TimetableSlotView[]} />
            ) : (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-400">
                لم يتم إسناد {child.name} إلى فصل دراسي بعد.
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
