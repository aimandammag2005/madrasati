import Link from "next/link";
import type { Metadata } from "next";
import {
  Plus,
  BookMarked,
  CalendarClock,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Search,
  Trash2,
  GraduationCap,
  Users,
  BookOpen,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { deleteHomeworkAction } from "@/app/actions/homework";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Alert } from "@/components/ui/Alert";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { formatDate, classLabel, truncate } from "@/lib/utils";

export const metadata: Metadata = { title: "الواجبات" };

function dueState(due: Date, todayUTC: Date) {
  const diff = Math.round((new Date(due).setUTCHours(0, 0, 0, 0) - todayUTC.getTime()) / (24 * 60 * 60 * 1000));
  if (diff < 0) return { key: "overdue", label: `متأخر ${Math.abs(diff)} يوم`, classes: "bg-rose-50 text-rose-700 ring-1 ring-rose-200" };
  if (diff === 0) return { key: "today", label: "التسليم اليوم", classes: "bg-amber-50 text-amber-700 ring-1 ring-amber-200" };
  if (diff === 1) return { key: "soon", label: "غداً آخر موعد", classes: "bg-amber-50 text-amber-700 ring-1 ring-amber-200" };
  if (diff <= 7) return { key: "upcoming", label: `بعد ${diff} أيام`, classes: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" };
  return { key: "upcoming", label: `بعد ${diff} يوماً`, classes: "bg-sky-50 text-sky-700 ring-1 ring-sky-200" };
}

export default async function HomeworkPage({
  searchParams,
}: {
  searchParams: { q?: string; classId?: string; status?: string; created?: string; deleted?: string; error?: string };
}) {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "TEACHER", "STUDENT", "PARENT", "ACCOUNTANT");
  const schoolId = user.schoolId;
  const now = new Date();
  const todayUTC = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const canCreate = user.role === "SCHOOL_ADMIN" || user.role === "TEACHER";

  // بناء شروط العرض حسب الدور
  let classOptions: { id: string; name: string; gradeLevel: { name: string } }[] = [];
  let baseWhere: Record<string, unknown> = { schoolId };
  let childrenByClass = new Map<string, string[]>();

  if (user.role === "TEACHER") {
    const teacher = await prisma.teacher.findUnique({ where: { userId: user.id } });
    if (teacher) {
      const slots = await prisma.timetableSlot.findMany({
        where: { schoolId, teacherId: teacher.id },
        distinct: ["classRoomId"],
        select: { classRoom: { select: { id: true, name: true, gradeLevel: { select: { name: true } } } } },
      });
      classOptions = slots.map((s) => s.classRoom);
      const ids = classOptions.map((c) => c.id);
      baseWhere = { schoolId, OR: [{ teacherId: teacher.id }, { classRoomId: { in: ids } }] };
    } else {
      baseWhere = { schoolId, id: "none" };
    }
  } else if (user.role === "SCHOOL_ADMIN" || user.role === "ACCOUNTANT") {
    classOptions = await prisma.classRoom.findMany({
      where: { schoolId },
      orderBy: [{ gradeLevel: { order: "asc" } }, { name: "asc" }],
      select: { id: true, name: true, gradeLevel: { select: { name: true } } },
    });
  } else if (user.role === "STUDENT") {
    const student = await prisma.student.findUnique({ where: { userId: user.id } });
    baseWhere = { schoolId, classRoomId: student?.classRoomId ?? "none" };
  } else if (user.role === "PARENT") {
    const parent = await prisma.parent.findUnique({
      where: { userId: user.id },
      include: { students: { select: { name: true, classRoomId: true } } },
    });
    const ids = Array.from(new Set(parent?.students.map((s) => s.classRoomId).filter((id): id is string => Boolean(id)) ?? []));
    baseWhere = { schoolId, classRoomId: { in: ids } };
    for (const st of parent?.students ?? []) {
      if (!st.classRoomId) continue;
      const list = childrenByClass.get(st.classRoomId) ?? [];
      list.push(st.name);
      childrenByClass.set(st.classRoomId, list);
    }
  }

  const q = (searchParams.q ?? "").trim();
  const classId = (searchParams.classId ?? "").trim();
  const status = searchParams.status ?? "";

  const allHomework = await prisma.homework.findMany({
    where: {
      ...(baseWhere as object),
      ...(canCreate && classId ? { classRoomId: classId } : {}),
      ...(q ? { OR: [{ title: { contains: q } }, { description: { contains: q } }] } : {}),
    },
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    include: {
      subject: { select: { name: true } },
      classRoom: { include: { gradeLevel: { select: { name: true } } } },
      teacher: { include: { user: { select: { name: true } } } },
    },
    take: 200,
  });

  const homework = allHomework.filter((h) => {
    const ds = dueState(h.dueDate, todayUTC).key;
    if (status === "upcoming") return ds !== "overdue";
    if (status === "overdue") return ds === "overdue";
    return true;
  });

  const upcoming = allHomework.filter((h) => dueState(h.dueDate, todayUTC).key !== "overdue");
  const overdue = allHomework.filter((h) => dueState(h.dueDate, todayUTC).key === "overdue");
  const weekEnd = new Date(todayUTC.getTime() + 7 * 24 * 60 * 60 * 1000);
  const thisWeek = allHomework.filter((h) => {
    const t = new Date(h.dueDate).getTime();
    return t >= todayUTC.getTime() && t <= weekEnd.getTime();
  });
  const subjectsCount = new Set(allHomework.map((h) => h.subject.name)).size;
  const classesCount = new Set(allHomework.map((h) => h.classRoomId)).size;

  return (
    <div className="space-y-6">
      <PageHeader
        title={user.role === "STUDENT" ? "واجباتي" : user.role === "PARENT" ? "واجبات أبنائك" : "الواجبات"}
        subtitle={
          user.role === "TEACHER"
            ? "إضافة الواجبات لفصولك ومتابعة مواعيد التسليم وإشعار الطلاب وأولياء الأمور"
            : user.role === "STUDENT"
              ? "الواجبات المطلوبة منك ومواعيد تسليمها"
              : user.role === "PARENT"
                ? "الواجبات المنزلية المطلوبة من أبنائك"
                : "إدارة الواجبات المنزلية وإرسال الإشعارات للطلاب وأولياء الأمور"
        }
        actions={
          canCreate ? (
            <Link href="/homework/new" className="btn-primary">
              <Plus className="h-4 w-4" />
              واجب جديد
            </Link>
          ) : undefined
        }
      />

      {searchParams.created && <Alert tone="success">تمت إضافة الواجب بنجاح وإرسال إشعارات للطلاب وأولياء الأمور.</Alert>}
      {searchParams.deleted && <Alert tone="success">تم حذف الواجب بنجاح.</Alert>}
      {searchParams.error === "forbidden" && <Alert tone="error">ليس لديك صلاحية لحذف هذا الواجب.</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title={canCreate ? "إجمالي الواجبات" : "كل الواجبات"} value={allHomework.length.toLocaleString("en-US")} hint={`${subjectsCount} مادة · ${classesCount} فصلاً`} icon={<BookMarked className="h-5 w-5" />} tone="brand" />
        <StatCard title="قادمة" value={upcoming.length.toLocaleString("en-US")} hint="لم ينتهِ موعد تسليمها" icon={<CalendarClock className="h-5 w-5" />} tone="sky" />
        <StatCard title="تسليم هذا الأسبوع" value={thisWeek.length.toLocaleString("en-US")} hint="خلال الأيام السبعة القادمة" icon={<Clock className="h-5 w-5" />} tone="violet" />
        <StatCard title="متأخرة" value={overdue.length.toLocaleString("en-US")} hint="انتهى موعد تسليمها" icon={<AlertTriangle className="h-5 w-5" />} tone={overdue.length > 0 ? "rose" : "amber"} />
      </div>

      <div className="card overflow-hidden">
        {canCreate && (
          <div className="border-b border-slate-100 p-4 sm:p-5">
            <form method="GET" className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input type="search" name="q" defaultValue={q} placeholder="ابحث بعنوان الواجب أو الوصف..." className="input pr-10" />
              </div>
              <select name="classId" defaultValue={classId} className="input sm:w-56">
                <option value="">جميع الفصول</option>
                {classOptions.map((c) => (
                  <option key={c.id} value={c.id}>{classLabel(c)}</option>
                ))}
              </select>
              <select name="status" defaultValue={status} className="input sm:w-44">
                <option value="">جميع المواعيد</option>
                <option value="upcoming">قادمة</option>
                <option value="overdue">متأخرة</option>
              </select>
              <button type="submit" className="btn-primary shrink-0">
                <Search className="h-4 w-4" />
                بحث
              </button>
              {(q || classId || status) && <Link href="/homework" className="btn-ghost shrink-0">مسح</Link>}
            </form>
          </div>
        )}

        {homework.length === 0 ? (
          <EmptyState
            icon={<BookMarked className="h-7 w-7" />}
            title={canCreate ? "لا توجد واجبات" : "لا توجد واجبات حالياً"}
            description={
              canCreate
                ? "أضف واجباً جديداً لفصل من فصولك مع تحديد المادة وموعد التسليم."
                : "سيظهر هنا أي واجب يضيفه معلمو الفصل."
            }
            action={
              canCreate && !q && !classId && !status ? (
                <Link href="/homework/new" className="btn-primary">
                  <Plus className="h-4 w-4" />
                  إضافة واجب جديد
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>الواجب</th>
                  <th>المادة</th>
                  <th>الفصل</th>
                  {user.role === "PARENT" && <th>الابن / الابنة</th>}
                  {canCreate && <th>أضافه</th>}
                  <th>موعد التسليم</th>
                  <th>الحالة</th>
                  {canCreate && <th>إجراء</th>}
                </tr>
              </thead>
              <tbody>
                {homework.map((h) => {
                  const ds = dueState(h.dueDate, todayUTC);
                  const isDone = ds.key === "overdue";
                  const owner = user.role === "SCHOOL_ADMIN" || (user.role === "TEACHER" && h.createdByName === user.name) || (user.role === "TEACHER" && h.teacher?.user.name === user.name);
                  return (
                    <tr key={h.id}>
                      <td className="max-w-[280px] whitespace-normal">
                        <p className="text-xs font-extrabold text-slate-800">{h.title}</p>
                        {h.description && <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">{truncate(h.description, 110)}</p>}
                      </td>
                      <td>
                        <span className="badge bg-violet-50 text-violet-700">
                          <BookOpen className="h-3 w-3" />
                          {h.subject.name}
                        </span>
                      </td>
                      <td className="text-xs text-slate-500">{classLabel(h.classRoom)}</td>
                      {user.role === "PARENT" && (
                        <td className="text-xs font-bold text-slate-600">{childrenByClass.get(h.classRoomId)?.join("، ") ?? "—"}</td>
                      )}
                      {canCreate && (
                        <td className="text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1.5">
                            <GraduationCap className="h-3.5 w-3.5 text-slate-300" />
                            {h.teacher?.user.name ?? h.createdByName ?? "—"}
                          </span>
                        </td>
                      )}
                      <td className="text-xs font-semibold text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarClock className="h-3.5 w-3.5 text-slate-300" />
                          {formatDate(h.dueDate)}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${ds.classes}`}>
                          {ds.key === "overdue" ? <AlertTriangle className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
                          {ds.label}
                        </span>
                      </td>
                      {canCreate && (
                        <td>
                          {owner ? (
                            <form action={deleteHomeworkAction}>
                              <input type="hidden" name="homeworkId" value={h.id} />
                              <ConfirmSubmit message={`سيتم حذف الواجب «${h.title}» نهائياً. هل أنت متأكد؟`} className="!text-rose-600 hover:!bg-rose-50">
                                <Trash2 className="h-3.5 w-3.5" />
                                حذف
                              </ConfirmSubmit>
                            </form>
                          ) : (
                            <span className="text-[11px] text-slate-300">للمشاهدة</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {user.role === "STUDENT" && (
        <div className="flex items-start gap-3 rounded-2xl bg-brand-50/70 px-5 py-4 text-xs leading-relaxed text-brand-800 ring-1 ring-brand-100">
          <Users className="mt-0.5 h-4 w-4 shrink-0" />
          <p>نصيحة: نظّم وقتك وابدأ بحل الواجبات ذات موعد التسليم الأقرب أولاً. راجع «جدولي» لمعرفة الحصص القادمة لكل مادة.</p>
        </div>
      )}
    </div>
  );
}
