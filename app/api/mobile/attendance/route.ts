import { prisma } from "@/lib/prisma";
import { getMobileUser, mobileError, mobileJson } from "@/lib/mobile";
import { formatDate, classLabel, toUTCDate, todayISO } from "@/lib/utils";
import { ATTENDANCE_STATUS } from "@/lib/constants";

export const dynamic = "force-dynamic";

/**
 * GET /api/mobile/attendance?childId=...&date=YYYY-MM-DD
 * سجل الحضور وفق الدور: الطالب (سجله)، ولي الأمر (أحد أبنائه أو المحدد)،
 * المعلم (سجلات فصوله المسندة)، مدير المدرسة (ملخص المدرسة).
 */
export async function GET(request: Request) {
  const auth = await getMobileUser(request);
  if (!auth.user) return auth.response;
  const user = auth.user;
  const schoolId = user.schoolId!;
  const { searchParams } = new URL(request.url);
  const childId = searchParams.get("childId") ?? "";
  const dateParam = searchParams.get("date") ?? "";
  const dateISO = /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : todayISO();

  const shape = (records: { status: string }[]) => {
    const present = records.filter((r) => r.status === "PRESENT").length;
    const late = records.filter((r) => r.status === "LATE").length;
    const absent = records.filter((r) => r.status === "ABSENT").length;
    const excused = records.filter((r) => r.status === "EXCUSED").length;
    return {
      present,
      late,
      absent,
      excused,
      total: records.length,
      rate: records.length ? Math.round(((present + late) / records.length) * 100) : 0,
    };
  };

  // ───────── الطالب ─────────
  if (user.role === "STUDENT") {
    const student = await prisma.student.findFirst({ where: { schoolId, userId: user.id } });
    if (!student) {
      return mobileJson({ scope: "student", date: formatDate(toUTCDate(dateISO)), summary: shape([]), records: [] });
    }
    const all = await prisma.attendance.findMany({
      where: { schoolId, studentId: student.id },
      orderBy: { date: "desc" },
    });
    return mobileJson({
      scope: "student",
      student: { id: student.id, name: student.name, studentNo: student.studentNo },
      date: formatDate(toUTCDate(dateISO)),
      summary: shape(all),
      records: all.slice(0, 120).map((r) => ({
        id: r.id,
        date: formatDate(r.date),
        status: r.status,
        statusLabel: ATTENDANCE_STATUS[r.status]?.label ?? r.status,
        note: r.note,
        studentName: student.name,
      })),
    });
  }

  // ───────── ولي الأمر ─────────
  if (user.role === "PARENT") {
    const parent = await prisma.parent.findFirst({
      where: { schoolId, userId: user.id },
      include: { students: { orderBy: { name: "asc" }, include: { classRoom: { include: { gradeLevel: { select: { name: true } } } } } } },
    });
    const children = parent?.students ?? [];
    if (children.length === 0) {
      return mobileJson({
        scope: "parent",
        children: [],
        student: null,
        date: formatDate(toUTCDate(dateISO)),
        summary: shape([]),
        records: [],
      });
    }
    const selected = children.find((c) => c.id === childId) ?? children[0];
    const all = await prisma.attendance.findMany({
      where: { schoolId, studentId: selected.id },
      orderBy: { date: "desc" },
    });
    return mobileJson({
      scope: "parent",
      children: children.map((c) => ({ id: c.id, name: c.name, classRoom: classLabel(c.classRoom) })),
      student: { id: selected.id, name: selected.name, studentNo: selected.studentNo, classRoom: classLabel(selected.classRoom) },
      date: formatDate(toUTCDate(dateISO)),
      summary: shape(all),
      records: all.slice(0, 120).map((r) => ({
        id: r.id,
        date: formatDate(r.date),
        status: r.status,
        statusLabel: ATTENDANCE_STATUS[r.status]?.label ?? r.status,
        note: r.note,
        studentName: selected.name,
      })),
    });
  }

  // ───────── المعلم ─────────
  if (user.role === "TEACHER") {
    const teacher = await prisma.teacher.findUnique({ where: { userId: user.id } });
    if (!teacher || teacher.schoolId !== schoolId) {
      return mobileJson({ scope: "teacher", date: formatDate(toUTCDate(dateISO)), summary: shape([]), records: [], classes: [] });
    }
    const slots = await prisma.timetableSlot.findMany({
      where: { schoolId, teacherId: teacher.id },
      select: { classRoomId: true },
      distinct: ["classRoomId"],
    });
    const classIds = slots.map((s) => s.classRoomId);
    const records = classIds.length
      ? await prisma.attendance.findMany({
          where: { schoolId, student: { classRoomId: { in: classIds } } },
          orderBy: [{ date: "desc" }],
          take: 300,
          include: { student: { include: { classRoom: { include: { gradeLevel: { select: { name: true } } } } } } },
        })
      : [];
    const dayDate = toUTCDate(dateISO);
    const dayRecords = records.filter((r) => new Date(r.date).getTime() === dayDate.getTime());
    return mobileJson({
      scope: "teacher",
      teacher: { id: teacher.id, name: user.name },
      date: formatDate(dayDate),
      daySummary: shape(dayRecords),
      summary: shape(records),
      records: records.slice(0, 150).map((r) => ({
        id: r.id,
        date: formatDate(r.date),
        status: r.status,
        statusLabel: ATTENDANCE_STATUS[r.status]?.label ?? r.status,
        note: r.note,
        studentName: r.student.name,
        className: classLabel(r.student.classRoom),
      })),
    });
  }

  // ───────── مدير المدرسة ─────────
  if (user.role === "SCHOOL_ADMIN") {
    const [groups, dayRecords] = await Promise.all([
      prisma.attendance.groupBy({ by: ["status"], where: { schoolId }, _count: { _all: true } }),
      prisma.attendance.findMany({
        where: { schoolId, date: toUTCDate(dateISO) },
        orderBy: { student: { name: "asc" } },
        include: { student: { include: { classRoom: { include: { gradeLevel: { select: { name: true } } } } } } },
      }),
    ]);
    const summary = { present: 0, late: 0, absent: 0, excused: 0 };
    for (const g of groups) {
      if (g.status === "PRESENT") summary.present = g._count._all;
      else if (g.status === "LATE") summary.late = g._count._all;
      else if (g.status === "ABSENT") summary.absent = g._count._all;
      else if (g.status === "EXCUSED") summary.excused = g._count._all;
    }
    const total = summary.present + summary.late + summary.absent + summary.excused;
    return mobileJson({
      scope: "admin",
      date: formatDate(toUTCDate(dateISO)),
      summary: { ...summary, total, rate: total ? Math.round(((summary.present + summary.late) / total) * 100) : 0 },
      daySummary: {
        present: dayRecords.filter((r) => r.status === "PRESENT").length,
        late: dayRecords.filter((r) => r.status === "LATE").length,
        absent: dayRecords.filter((r) => r.status === "ABSENT").length,
        excused: dayRecords.filter((r) => r.status === "EXCUSED").length,
        total: dayRecords.length,
      },
      records: dayRecords.map((r) => ({
        id: r.id,
        date: formatDate(r.date),
        status: r.status,
        statusLabel: ATTENDANCE_STATUS[r.status]?.label ?? r.status,
        note: r.note,
        studentName: r.student.name,
        className: classLabel(r.student.classRoom),
      })),
    });
  }

  return mobileError("هذه الخدمة غير متاحة لدورك.", 403);
}
