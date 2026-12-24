import Link from "next/link";
import type { Metadata } from "next";
import {
  ClipboardCheck,
  CalendarDays,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  FileCheck2,
  ChevronRight,
  ChevronLeft,
  GraduationCap,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Alert } from "@/components/ui/Alert";
import { Avatar } from "@/components/ui/Avatar";
import { AttendanceForm, type AttendanceRow } from "@/components/forms/AttendanceForm";
import { ATTENDANCE_STATUS } from "@/lib/constants";
import { formatDate, percent, toUTCDate, classLabel } from "@/lib/utils";

export const metadata: Metadata = { title: "الحضور والغياب" };

function localDateISO(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function shiftDay(iso: string, delta: number) {
  const d = new Date(`${iso}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

const AR_DAY_NAMES = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

function ReadingTable({
  records,
}: {
  records: {
    id: string;
    date: Date;
    status: string;
    note: string | null;
    student?: { name: string } | null;
  }[];
}) {
  const showStudent = records.some((r) => r.student);
  return (
    <div className="table-scroll mt-4">
      <table className="data-table">
        <thead>
          <tr>
            {showStudent && <th>الطالب</th>}
            <th>التاريخ</th>
            <th>اليوم</th>
            <th>الحالة</th>
            <th>ملاحظة</th>
          </tr>
        </thead>
        <tbody>
          {records.length === 0 && (
            <tr>
              <td colSpan={showStudent ? 5 : 4} className="py-8 text-center text-xs text-slate-400">
                لا توجد سجلات حضور.
              </td>
            </tr>
          )}
          {records.map((r) => {
            const meta = ATTENDANCE_STATUS[r.status] ?? ATTENDANCE_STATUS.PRESENT;
            return (
              <tr key={r.id}>
                {showStudent && <td className="text-xs font-bold text-slate-700">{r.student?.name ?? "—"}</td>}
                <td className="text-xs font-semibold text-slate-600">{formatDate(r.date)}</td>
                <td className="text-xs text-slate-500">{AR_DAY_NAMES[new Date(r.date).getUTCDay()]}</td>
                <td>
                  <span className={`badge ${meta.classes}`}>{meta.label}</span>
                </td>
                <td className="text-xs text-slate-500">{r.note ?? "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: { classId?: string; date?: string; saved?: string };
}) {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "TEACHER", "PARENT", "STUDENT");
  const schoolId = user.schoolId;

  const now = new Date();
  const todayISO = localDateISO(now);
  const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  // ───────────────────────── ولي الأمر ─────────────────────────
  if (user.role === "PARENT") {
    const parent = await prisma.parent.findUnique({
      where: { userId: user.id },
      include: {
        students: {
          orderBy: { name: "asc" },
          include: { classRoom: { include: { gradeLevel: true } } },
        },
      },
    });
    const childIds = parent?.students.map((s) => s.id) ?? [];
    const records = await prisma.attendance.findMany({
      where: { schoolId, studentId: { in: childIds } },
      orderBy: { date: "desc" },
      take: 120,
      include: { student: { select: { name: true } } },
    });
    const recent = records.slice(0, 40);

    return (
      <div className="space-y-6">
        <PageHeader title="الحضور والغياب" subtitle={`متابعة حضور وغياب أبنائك · ${user.schoolName}`} />
        {(!parent || parent.students.length === 0) && (
          <div className="card">
            <EmptyState icon={<Users className="h-7 w-7" />} title="لا يوجد أبناء مرتبطون بحسابك" />
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {parent?.students.map((child) => {
            const childRecords = records.filter((r) => r.studentId === child.id);
            const present = childRecords.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
            const rate = percent(present, childRecords.length);
            const absent = childRecords.filter((r) => r.status === "ABSENT").length;
            const late = childRecords.filter((r) => r.status === "LATE").length;
            const todayRecord = childRecords.find((r) => localDateISO(new Date(r.date)) === todayISO);
            return (
              <div key={child.id} className="card card-pad">
                <div className="flex items-center gap-3">
                  <Avatar name={child.name} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold text-slate-800">{child.name}</p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-400">
                      {child.classRoom ? classLabel(child.classRoom) : "غير مسند"}
                    </p>
                  </div>
                  <span className={`badge ${rate >= 90 ? "bg-emerald-50 text-emerald-700" : rate >= 75 ? "bg-amber-50 text-amber-700" : "bg-rose-50 text-rose-700"}`}>
                    {rate}% حضور
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-emerald-50/70 px-2 py-2.5">
                    <p className="text-lg font-black text-emerald-700">{childRecords.filter((r) => r.status === "PRESENT").length}</p>
                    <p className="text-[10px] font-bold text-emerald-600">حاضر</p>
                  </div>
                  <div className="rounded-xl bg-amber-50/70 px-2 py-2.5">
                    <p className="text-lg font-black text-amber-700">{late}</p>
                    <p className="text-[10px] font-bold text-amber-600">متأخر</p>
                  </div>
                  <div className="rounded-xl bg-rose-50/70 px-2 py-2.5">
                    <p className="text-lg font-black text-rose-700">{absent}</p>
                    <p className="text-[10px] font-bold text-rose-600">غائب</p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-[11px]">
                  <span className="font-semibold text-slate-500">حالة اليوم</span>
                  {todayRecord ? (
                    <span className={`badge ${(ATTENDANCE_STATUS[todayRecord.status] ?? ATTENDANCE_STATUS.PRESENT).classes}`}>
                      {(ATTENDANCE_STATUS[todayRecord.status] ?? ATTENDANCE_STATUS.PRESENT).label}
                    </span>
                  ) : (
                    <span className="font-bold text-slate-400">لم يُسجل بعد</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="card overflow-hidden">
          <div className="px-5 pt-5">
            <h2 className="section-title">سجل الحضور والغياب</h2>
            <p className="muted mt-0.5">آخر السجلات لجميع الأبناء</p>
          </div>
          <div className="px-1 pb-2">
            <ReadingTable records={recent} />
          </div>
        </div>
      </div>
    );
  }

  // ───────────────────────── الطالب ─────────────────────────
  if (user.role === "STUDENT") {
    const student = await prisma.student.findUnique({
      where: { userId: user.id },
      include: { classRoom: { include: { gradeLevel: true } } },
    });
    if (!student) {
      return (
        <div className="space-y-6">
          <PageHeader title="حضوري" subtitle="سجل الحضور والغياب الخاص بك" />
          <div className="card">
            <EmptyState icon={<GraduationCap className="h-7 w-7" />} title="لم يتم ربط حسابك بملف طالب" />
          </div>
        </div>
      );
    }
    const records = await prisma.attendance.findMany({
      where: { schoolId, studentId: student.id },
      orderBy: { date: "desc" },
      take: 60,
    });
    const present = records.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
    const rate = percent(present, records.length);
    const absent = records.filter((r) => r.status === "ABSENT").length;
    const late = records.filter((r) => r.status === "LATE").length;
    const excused = records.filter((r) => r.status === "EXCUSED").length;

    return (
      <div className="space-y-6">
        <PageHeader title="حضوري" subtitle={`${student.name} · ${student.classRoom ? classLabel(student.classRoom) : "غير مسند"}`} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard title="نسبة الحضور" value={`${rate}%`} hint={`من ${records.length} يوماً مسجلاً`} icon={<ClipboardCheck className="h-5 w-5" />} tone="brand" />
          <StatCard title="أيام الحضور" value={present.toLocaleString("en-US")} hint="حاضر أو متأخر" icon={<CheckCircle2 className="h-5 w-5" />} tone="sky" />
          <StatCard title="أيام الغياب" value={absent.toLocaleString("en-US")} hint="غياب بدون عذر" icon={<XCircle className="h-5 w-5" />} tone={absent > 0 ? "rose" : "violet"} />
          <StatCard title="تأخر / بعذر" value={`${late} / ${excused}`} hint="سجلات التأخر والغياب بعذر" icon={<Clock className="h-5 w-5" />} tone="amber" />
        </div>
        <div className="card overflow-hidden">
          <div className="px-5 pt-5">
            <h2 className="section-title">سجل الحضور</h2>
            <p className="muted mt-0.5">آخر 60 سجلاً دراسياً</p>
          </div>
          <div className="px-1 pb-2">
            <ReadingTable records={records} />
          </div>
        </div>
      </div>
    );
  }

  // ───────────────────────── المعلم / مدير المدرسة ─────────────────────────
  let accessibleClasses: { id: string; name: string; gradeLevel: { name: string }; capacity: number }[] = [];
  if (user.role === "SCHOOL_ADMIN") {
    accessibleClasses = await prisma.classRoom.findMany({
      where: { schoolId },
      orderBy: [{ gradeLevel: { order: "asc" } }, { name: "asc" }],
      select: { id: true, name: true, capacity: true, gradeLevel: { select: { name: true } } },
    });
  } else {
    const teacher = await prisma.teacher.findUnique({ where: { userId: user.id } });
    if (teacher) {
      const slots = await prisma.timetableSlot.findMany({
        where: { schoolId, teacherId: teacher.id },
        distinct: ["classRoomId"],
        select: {
          classRoom: { select: { id: true, name: true, capacity: true, gradeLevel: { select: { name: true } } } },
        },
      });
      accessibleClasses = slots
        .map((s) => s.classRoom)
        .sort((a, b) => a.gradeLevel.name.localeCompare(b.gradeLevel.name, "ar") || a.name.localeCompare(b.name, "ar"));
    }
  }

  if (accessibleClasses.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="الحضور والغياب" subtitle="تسجيل الحضور اليومي للفصول" />
        <div className="card">
          <EmptyState
            icon={<ClipboardCheck className="h-7 w-7" />}
            title="لا توجد فصول متاحة لتسجيل الحضور"
            description={user.role === "TEACHER" ? "لم تُسند إليك حصص بعد. تواصل مع إدارة المدرسة لإدراجك في الجدول الدراسي." : "أضف الفصول والطلاب أولاً من صفحات الإعداد."}
            action={user.role === "SCHOOL_ADMIN" ? <Link href="/academics" className="btn-primary">إعداد الفصول</Link> : undefined}
          />
        </div>
      </div>
    );
  }

  const selectedClass = accessibleClasses.find((c) => c.id === searchParams.classId) ?? accessibleClasses[0];
  const dateISO = /^\d{4}-\d{2}-\d{2}$/.test(searchParams.date ?? "") ? searchParams.date! : todayISO;
  const date = toUTCDate(dateISO);
  const dateObj = new Date(`${dateISO}T00:00:00.000Z`);
  const dateLabel = `${formatDate(dateObj)} (${AR_DAY_NAMES[dateObj.getUTCDay()]})`;

  const [students, existing, monthRecords, allClasses] = await Promise.all([
    prisma.student.findMany({
      where: { schoolId, classRoomId: selectedClass.id, status: "ACTIVE" },
      orderBy: { name: "asc" },
      select: { id: true, name: true, studentNo: true },
    }),
    prisma.attendance.findMany({
      where: { schoolId, date, student: { classRoomId: selectedClass.id } },
      select: { studentId: true, status: true, note: true },
    }),
    prisma.attendance.findMany({
      where: { schoolId, date: { gte: monthAgo }, student: { classRoomId: selectedClass.id } },
      select: { status: true },
    }),
    Promise.resolve(accessibleClasses),
  ]);

  const existingMap = new Map(existing.map((e) => [e.studentId, e]));
  const rows: AttendanceRow[] = students.map((s) => ({
    id: s.id,
    name: s.name,
    studentNo: s.studentNo,
    status: existingMap.get(s.id)?.status ?? "PRESENT",
    note: existingMap.get(s.id)?.note ?? "",
  }));

  const monthPresent = monthRecords.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
  const monthRate = percent(monthPresent, monthRecords.length);
  const todayAbsent = existing.filter((e) => e.status === "ABSENT").length;
  const todayPresent = existing.filter((e) => e.status === "PRESENT" || e.status === "LATE").length;
  const recorded = existing.length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="الحضور والغياب"
        subtitle="تسجيل الحضور اليومي، متابعة الغياب وإشعار أولياء الأمور تلقائياً"
      />

      {searchParams.saved && <Alert tone="success">تم حفظ سجل الحضور بنجاح{dateISO === todayISO ? " ليوم اليوم" : ` ليوم ${dateLabel}`}. {todayAbsent > 0 ? `أُرسل إشعار لأولياء أمور ${todayAbsent} طالب غائب.` : "لا يوجد غياب اليوم."}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="طلاب الفصل" value={students.length.toLocaleString("en-US")} hint={classLabel(selectedClass)} icon={<Users className="h-5 w-5" />} tone="brand" />
        <StatCard title="المسجلون لهذا اليوم" value={`${recorded} / ${students.length}`} hint={recorded === 0 ? "لم يُسجل الحضور بعد" : `${todayPresent} حاضر · ${todayAbsent} غائب`} icon={<FileCheck2 className="h-5 w-5" />} tone="sky" />
        <StatCard title="نسبة حضور الفصل" value={`${monthRate}%`} hint="آخر 30 يوماً" icon={<ClipboardCheck className="h-5 w-5" />} tone="violet" />
        <StatCard title="غياب الشهر" value={monthRecords.filter((r) => r.status === "ABSENT").length.toLocaleString("en-US")} hint={`${monthRecords.filter((r) => r.status === "LATE").length} تأخر · ${monthRecords.filter((r) => r.status === "EXCUSED").length} بعذر`} icon={<XCircle className="h-5 w-5" />} tone={todayAbsent > 0 ? "rose" : "amber"} />
      </div>

      <div className="card card-pad">
        <form method="GET" className="grid gap-3 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-5">
            <label className="label" htmlFor="att-class">الفصل الدراسي</label>
            <select id="att-class" name="classId" defaultValue={selectedClass.id} className="input">
              {allClasses.map((c) => (
                <option key={c.id} value={c.id}>{classLabel(c)}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-4">
            <label className="label" htmlFor="att-date">التاريخ</label>
            <input id="att-date" type="date" name="date" defaultValue={dateISO} max={todayISO} className="input" dir="ltr" />
          </div>
          <div className="flex gap-2 sm:col-span-3">
            <button type="submit" className="btn-primary flex-1">
              <CalendarDays className="h-4 w-4" />
              عرض القائمة
            </button>
          </div>
        </form>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-slate-400">انتقال سريع:</span>
          <Link href={`/attendance?classId=${selectedClass.id}&date=${todayISO}`} className={`badge ${dateISO === todayISO ? "bg-brand-50 text-brand-700 ring-1 ring-brand-200" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}>اليوم</Link>
          <Link href={`/attendance?classId=${selectedClass.id}&date=${shiftDay(todayISO, -1)}`} className={`badge ${dateISO === shiftDay(todayISO, -1) ? "bg-brand-50 text-brand-700 ring-1 ring-brand-200" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}>أمس</Link>
          <span className="mx-1 h-4 w-px bg-slate-200" />
          <Link href={`/attendance?classId=${selectedClass.id}&date=${shiftDay(dateISO, -1)}`} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-500 hover:bg-slate-100">
            <ChevronRight className="h-3.5 w-3.5" />
            اليوم السابق
          </Link>
          {dateISO < todayISO && (
            <Link href={`/attendance?classId=${selectedClass.id}&date=${shiftDay(dateISO, 1)}`} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-500 hover:bg-slate-100">
              اليوم التالي
              <ChevronLeft className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="section-title">كشف الحضور — {classLabel(selectedClass)}</h2>
            <p className="muted mt-0.5">{dateLabel} · {students.length} طالباً</p>
          </div>
          {recorded > 0 && (
            <span className="badge bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              تم تسجيل الحضور مسبقاً — يمكنك التعديل
            </span>
          )}
        </div>

        {students.length === 0 ? (
          <EmptyState
            icon={<Users className="h-7 w-7" />}
            title="لا يوجد طلاب نشطون في هذا الفصل"
            description="أضف الطلاب إلى هذا الفصل من صفحة الطلاب أولاً."
            action={<Link href="/students/new" className="btn-primary">إضافة طالب</Link>}
          />
        ) : (
          <AttendanceForm
            key={`${selectedClass.id}-${dateISO}`}
            classRoomId={selectedClass.id}
            dateISO={dateISO}
            dateLabel={dateLabel}
            rows={rows}
          />
        )}
      </div>
    </div>
  );
}
