import Link from "next/link";
import {
  CalendarDays,
  Users,
  ClipboardCheck,
  BookMarked,
  Plus,
  ArrowLeft,
  Clock,
  BookOpen,
  Bell,
  GraduationCap,
  Layers,
  FileBarChart,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate, timeAgo, classLabel } from "@/lib/utils";
import { DAYS, EXAM_TYPES, NOTIFICATION_TYPES } from "@/lib/constants";

export async function TeacherDashboard({ user }: { user: SessionUser }) {
  const teacher = await prisma.teacher.findUnique({
    where: { userId: user.id },
    include: { subject: true },
  });

  if (!teacher) {
    return (
      <div className="card">
        <EmptyState
          icon={<GraduationCap className="h-7 w-7" />}
          title="لم يتم ربط حسابك بملف معلم"
          description="يرجى التواصل مع إدارة المدرسة لربط حسابك بملف المعلم الخاص بك."
        />
      </div>
    );
  }

  const schoolId = teacher.schoolId;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayDay = now.getDay();

  const [allSlots, myHomework, upcomingExams, notifications] = await Promise.all([
    prisma.timetableSlot.findMany({
      where: { teacherId: teacher.id },
      orderBy: [{ dayOfWeek: "asc" }, { period: "asc" }],
      include: {
        subject: true,
        classRoom: { include: { gradeLevel: true } },
      },
    }),
    prisma.homework.findMany({
      where: { teacherId: teacher.id },
      orderBy: { dueDate: "desc" },
      take: 5,
      include: {
        subject: true,
        classRoom: { include: { gradeLevel: true } },
      },
    }),
    prisma.exam.findMany({
      where: {
        schoolId,
        date: { gte: today },
        classRoom: { timetable: { some: { teacherId: teacher.id } } },
      },
      orderBy: { date: "asc" },
      take: 4,
      include: { subject: true, classRoom: { include: { gradeLevel: true } } },
    }),
    prisma.notification.findMany({
      where: { userId: user.id, read: false },
      orderBy: { createdAt: "desc" },
      take: 4,
    }),
  ]);

  const classMap = new Map<string, (typeof allSlots)[number]["classRoom"]>();
  for (const slot of allSlots) classMap.set(slot.classRoomId, slot.classRoom);
  const classIds = Array.from(classMap.keys());

  const [studentsCount, studentsPerClass, homeworkCount] = await Promise.all([
    prisma.student.count({ where: { schoolId, classRoomId: { in: classIds }, status: "ACTIVE" } }),
    prisma.student.groupBy({
      by: ["classRoomId"],
      where: { schoolId, classRoomId: { in: classIds }, status: "ACTIVE" },
      _count: { _all: true },
    }),
    prisma.homework.count({ where: { teacherId: teacher.id } }),
  ]);

  const todaySchedule = allSlots.filter((s) => s.dayOfWeek === todayDay);
  const weekDays = [0, 1, 2, 3, 4];
  const countByClass = new Map(studentsPerClass.map((c) => [c.classRoomId ?? "", c._count._all]));

  return (
    <div className="space-y-6">
      <PageHeader
        title="لوحة المعلم"
        subtitle={`أهلاً ${user.name} · ${teacher.subject?.name ?? "معلم"} · ${DAYS[todayDay]}`}
        actions={
          <>
            <Link href="/exams/new" className="btn-secondary">
              <BookOpen className="h-4 w-4" />
              اختبار جديد
            </Link>
            <Link href="/attendance" className="btn-primary">
              <ClipboardCheck className="h-4 w-4" />
              تسجيل الحضور
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="حصص اليوم"
          value={todaySchedule.length.toLocaleString("en-US")}
          hint={todaySchedule[0] ? `أول حصة ${todaySchedule[0].startTime} — ${todaySchedule[0].subject.name}` : "لا توجد حصص اليوم"}
          icon={<Clock className="h-5 w-5" />}
          tone="brand"
        />
        <StatCard
          title="فصولي"
          value={classIds.length.toLocaleString("en-US")}
          hint="فصول تدرّس فيها خلال الأسبوع"
          icon={<Layers className="h-5 w-5" />}
          tone="sky"
        />
        <StatCard
          title="طلابي"
          value={studentsCount.toLocaleString("en-US")}
          hint="طالب في فصولك"
          icon={<Users className="h-5 w-5" />}
          tone="violet"
        />
        <StatCard
          title="الواجبات"
          value={homeworkCount.toLocaleString("en-US")}
          hint={`${myHomework.length ? "آخر واجب: " + myHomework[0].title : "لم تُضف واجبات"}`}
          icon={<BookMarked className="h-5 w-5" />}
          tone="amber"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card card-pad xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="section-title">جدول اليوم — {DAYS[todayDay]}</h2>
              <p className="muted mt-0.5">{formatDate(now)}</p>
            </div>
            <Link href="/timetable" className="text-[11px] font-bold text-brand-600 hover:underline">الجدول الكامل</Link>
          </div>

          {todaySchedule.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-5 py-10 text-center">
              <CalendarDays className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-3 text-sm font-bold text-slate-600">لا توجد حصص مجدولة اليوم</p>
              <p className="mt-1 text-xs text-slate-400">استمتع بيومك، أو راجع واجبات طلابك.</p>
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              {todaySchedule.map((slot) => (
                <div key={slot.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3.5 sm:flex-nowrap">
                  <div className="flex h-12 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-white text-brand-700 shadow-sm ring-1 ring-slate-100">
                    <span className="text-[10px] font-bold text-slate-400">الحصة {slot.period}</span>
                    <span className="text-[11px] font-extrabold" dir="ltr">{slot.startTime}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold text-slate-800">{slot.subject.name}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {slot.classRoom.gradeLevel.name} - {slot.classRoom.name} · {slot.endTime} انتهاء
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link href={`/attendance?classId=${slot.classRoomId}`} className="btn-secondary btn-sm">
                      <ClipboardCheck className="h-3.5 w-3.5" />
                      الحضور
                    </Link>
                    <Link href={`/exams/new?classId=${slot.classRoomId}&subjectId=${slot.subjectId}`} className="btn-ghost btn-sm">
                      اختبار
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-5">
          <div className="card card-pad">
            <div className="flex items-center justify-between">
              <h2 className="section-title">فصولي</h2>
              <Link href="/timetable" className="text-[11px] font-bold text-brand-600 hover:underline">الجدول</Link>
            </div>
            <div className="mt-4 space-y-2.5">
              {Array.from(classMap.values()).map((cls) => (
                <div key={cls.id} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                    <GraduationCap className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-slate-700">{classLabel(cls)}</p>
                    <p className="text-[10px] text-slate-400">{countByClass.get(cls.id) ?? 0} طالب</p>
                  </div>
                  <Link href={`/students?classId=${cls.id}`} className="text-[11px] font-bold text-brand-600 hover:underline">
                    الطلاب
                  </Link>
                </div>
              ))}
              {classMap.size === 0 && <p className="muted">لم تُسند إليك فصول بعد.</p>}
            </div>
          </div>

          <div className="card card-pad">
            <div className="flex items-center justify-between">
              <h2 className="section-title">إشعارات غير مقروءة</h2>
              <Link href="/notifications" className="text-[11px] font-bold text-brand-600 hover:underline">الكل</Link>
            </div>
            <div className="mt-4 space-y-3">
              {notifications.length === 0 && <p className="muted">لا توجد إشعارات جديدة.</p>}
              {notifications.map((n) => {
                const type = NOTIFICATION_TYPES[n.type] ?? NOTIFICATION_TYPES.INFO;
                return (
                  <div key={n.id} className="flex items-start gap-2.5">
                    <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${type.color}`}>
                      <Bell className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-700">{n.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-400">{n.body}</p>
                      <p className="mt-1 text-[10px] text-slate-300">{timeAgo(n.createdAt)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card card-pad xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="section-title">جدولي الأسبوعي</h2>
              <p className="muted mt-0.5">توزيع حصصك خلال أيام الأسبوع</p>
            </div>
            <Link href="/timetable" className="btn-secondary btn-sm">
              <CalendarDays className="h-3.5 w-3.5" />
              الجدول
            </Link>
          </div>
          <div className="table-scroll mt-4 pb-1">
            <div className="grid min-w-[620px] grid-cols-5 gap-2.5">
              {weekDays.map((day) => {
                const slots = allSlots.filter((s) => s.dayOfWeek === day);
                return (
                  <div key={day} className={`rounded-xl border p-2.5 ${day === todayDay ? "border-brand-300 bg-brand-50/40" : "border-slate-100 bg-slate-50/40"}`}>
                    <p className={`mb-2 text-center text-[11px] font-extrabold ${day === todayDay ? "text-brand-700" : "text-slate-500"}`}>
                      {DAYS[day]}
                    </p>
                    <div className="space-y-1.5">
                      {slots.length === 0 && <p className="py-3 text-center text-[10px] text-slate-300">لا حصص</p>}
                      {slots.map((s) => (
                        <div key={s.id} className="rounded-lg bg-white p-2 shadow-sm ring-1 ring-slate-100">
                          <p className="truncate text-[10px] font-extrabold text-slate-700">{s.subject.name}</p>
                          <p className="mt-0.5 truncate text-[9px] text-slate-400">{s.classRoom.gradeLevel.name.replace("الصف ", "")} - {s.classRoom.name}</p>
                          <p className="mt-1 text-[9px] font-bold text-brand-600" dir="ltr">{s.startTime}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="card card-pad">
          <div className="flex items-center justify-between">
            <h2 className="section-title">اختبارات قادمة</h2>
            <Link href="/exams" className="text-[11px] font-bold text-brand-600 hover:underline">الكل</Link>
          </div>
          <div className="mt-4 space-y-3">
            {upcomingExams.length === 0 && <p className="muted">لا توجد اختبارات قادمة.</p>}
            {upcomingExams.map((e) => (
              <Link key={e.id} href={`/exams/${e.id}`} className="flex items-center gap-3 rounded-xl border border-slate-100 p-2.5 transition hover:border-brand-200 hover:bg-brand-50/30">
                <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg bg-violet-50 text-violet-700">
                  <span className="text-sm font-extrabold leading-none">{new Date(e.date).getDate()}</span>
                  <span className="text-[9px] font-semibold">{new Date(e.date).getMonth() + 1}/{new Date(e.date).getFullYear() % 100}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-slate-700">{e.title}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {EXAM_TYPES[e.type] ?? e.type} · {e.classRoom.gradeLevel.name} - {e.classRoom.name}
                  </p>
                </div>
                <span className={`badge ${e.published ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                  {e.published ? "منشور" : "درجات"}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-5">
          <div>
            <h2 className="section-title">آخر الواجبات</h2>
            <p className="muted mt-0.5">الواجبات التي أضفتها لفصولك</p>
          </div>
          <Link href="/homework/new" className="btn-primary btn-sm">
            <Plus className="h-3.5 w-3.5" />
            واجب جديد
          </Link>
        </div>
        <div className="table-scroll mt-4">
          <table className="data-table">
            <thead>
              <tr>
                <th>الواجب</th>
                <th>المادة</th>
                <th>الفصل</th>
                <th>موعد التسليم</th>
                <th>إجراء</th>
              </tr>
            </thead>
            <tbody>
              {myHomework.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-slate-400">لم تُضف واجبات بعد.</td>
                </tr>
              )}
              {myHomework.map((h) => (
                <tr key={h.id}>
                  <td>
                    <p className="text-xs font-bold text-slate-700">{h.title}</p>
                    <p className="mt-0.5 max-w-xs truncate text-[10px] text-slate-400">{h.description}</p>
                  </td>
                  <td className="text-xs text-slate-500">{h.subject.name}</td>
                  <td className="text-xs text-slate-500">{classLabel(h.classRoom)}</td>
                  <td className="text-xs text-slate-500">{formatDate(h.dueDate)}</td>
                  <td>
                    <Link href="/homework" className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-600 hover:underline">
                      عرض
                      <ArrowLeft className="h-3 w-3" />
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
