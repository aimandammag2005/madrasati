import { prisma } from "@/lib/prisma";
import { getMobileUser, mobileJson } from "@/lib/mobile";
import { DAYS } from "@/lib/constants";
import { classLabel } from "@/lib/utils";

export const dynamic = "force-dynamic";

/**
 * GET /api/mobile/timetable?childId=...&day=0..6
 * الجدول الأسبوعي: الطالب (فصله)، ولي الأمر (فصل الابن)، المعلم (حصصه).
 * day اختياري لتصفية يوم محدد (0=الأحد ... 6=السبت).
 */
export async function GET(request: Request) {
  const auth = await getMobileUser(request);
  if (!auth.user) return auth.response;
  const user = auth.user;
  const schoolId = user.schoolId!;
  const { searchParams } = new URL(request.url);
  const childId = searchParams.get("childId") ?? "";
  const dayParam = searchParams.get("day");
  const dayFilter = dayParam !== null && /^[0-6]$/.test(dayParam) ? Number(dayParam) : null;

  const include = {
    subject: { select: { name: true } },
    classRoom: { include: { gradeLevel: { select: { name: true } } } },
    teacher: { include: { user: { select: { name: true } } } },
  } as const;

  const mapSlot = (s: {
    id: string;
    dayOfWeek: number;
    period: number;
    startTime: string;
    endTime: string;
    subject: { name: string };
    classRoom: { name: string; gradeLevel: { name: string } };
    teacher: { user: { name: string } } | null;
  }) => ({
    id: s.id,
    dayOfWeek: s.dayOfWeek,
    dayName: DAYS[s.dayOfWeek] ?? "",
    period: s.period,
    startTime: s.startTime,
    endTime: s.endTime,
    subject: s.subject.name,
    classRoom: classLabel(s.classRoom),
    teacher: s.teacher?.user.name ?? null,
  });

  if (user.role === "STUDENT") {
    const student = await prisma.student.findFirst({ where: { schoolId, userId: user.id } });
    if (!student?.classRoomId) return mobileJson({ scope: "student", classRoom: null, slots: [] });
    const slots = await prisma.timetableSlot.findMany({
      where: { schoolId, classRoomId: student.classRoomId, ...(dayFilter !== null ? { dayOfWeek: dayFilter } : {}) },
      orderBy: [{ dayOfWeek: "asc" }, { period: "asc" }],
      include,
    });
    return mobileJson({ scope: "student", classRoom: student.classRoomId, slots: slots.map(mapSlot) });
  }

  if (user.role === "PARENT") {
    const parent = await prisma.parent.findFirst({
      where: { schoolId, userId: user.id },
      include: {
        students: {
          orderBy: { name: "asc" },
          include: { classRoom: { include: { gradeLevel: { select: { name: true } } } } },
        },
      },
    });
    const children = parent?.students ?? [];
    if (children.length === 0) return mobileJson({ scope: "parent", children: [], student: null, slots: [] });
    const selected = children.find((c) => c.id === childId) ?? children[0];
    const slots = selected.classRoomId
      ? await prisma.timetableSlot.findMany({
          where: { schoolId, classRoomId: selected.classRoomId, ...(dayFilter !== null ? { dayOfWeek: dayFilter } : {}) },
          orderBy: [{ dayOfWeek: "asc" }, { period: "asc" }],
          include,
        })
      : [];
    return mobileJson({
      scope: "parent",
      children: children.map((c) => ({ id: c.id, name: c.name, classRoom: classLabel(c.classRoom) })),
      student: { id: selected.id, name: selected.name, classRoom: classLabel(selected.classRoom) },
      slots: slots.map(mapSlot),
    });
  }

  if (user.role === "TEACHER") {
    const teacher = await prisma.teacher.findUnique({ where: { userId: user.id } });
    if (!teacher || teacher.schoolId !== schoolId) return mobileJson({ scope: "teacher", slots: [] });
    const slots = await prisma.timetableSlot.findMany({
      where: { schoolId, teacherId: teacher.id, ...(dayFilter !== null ? { dayOfWeek: dayFilter } : {}) },
      orderBy: [{ dayOfWeek: "asc" }, { period: "asc" }],
      include,
    });
    return mobileJson({ scope: "teacher", slots: slots.map(mapSlot) });
  }

  return mobileJson({ scope: user.role, slots: [] });
}
