import { prisma } from "@/lib/prisma";
import { getMobileUser, mobileJson } from "@/lib/mobile";
import { formatDate, classLabel } from "@/lib/utils";

export const dynamic = "force-dynamic";

/**
 * GET /api/mobile/homework?childId=...
 * الواجبات حسب الدور: الطالب (واجبات فصله)، ولي الأمر (فصل الابن)،
 * المعلم (واجباته / فصوله)، مدير المدرسة (أحدث الواجبات).
 */
export async function GET(request: Request) {
  const auth = await getMobileUser(request);
  if (!auth.user) return auth.response;
  const user = auth.user;
  const schoolId = user.schoolId!;
  const { searchParams } = new URL(request.url);
  const childId = searchParams.get("childId") ?? "";
  const now = new Date();
  const todayUTC = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

  const mapHw = (h: {
    id: string;
    title: string;
    description: string | null;
    dueDate: Date;
    createdAt: Date;
    createdByName: string | null;
    subject: { name: string };
    classRoom: { name: string; gradeLevel: { name: string } };
  }) => ({
    id: h.id,
    title: h.title,
    description: h.description,
    subject: h.subject.name,
    classRoom: classLabel(h.classRoom),
    dueDate: formatDate(h.dueDate),
    createdByName: h.createdByName,
    isUpcoming: new Date(h.dueDate) >= todayUTC,
  });

  const include = {
    subject: { select: { name: true } },
    classRoom: { include: { gradeLevel: { select: { name: true } } } },
  } as const;

  if (user.role === "STUDENT") {
    const student = await prisma.student.findFirst({ where: { schoolId, userId: user.id } });
    const homework = student?.classRoomId
      ? await prisma.homework.findMany({
          where: { schoolId, classRoomId: student.classRoomId },
          orderBy: { dueDate: "desc" },
          take: 60,
          include,
        })
      : [];
    return mobileJson({ scope: "student", homework: homework.map(mapHw) });
  }

  if (user.role === "PARENT") {
    const parent = await prisma.parent.findFirst({
      where: { schoolId, userId: user.id },
      include: { students: { orderBy: { name: "asc" }, select: { id: true, name: true, classRoomId: true } } },
    });
    const children = parent?.students ?? [];
    if (children.length === 0) return mobileJson({ scope: "parent", children: [], student: null, homework: [] });
    const selected = children.find((c) => c.id === childId) ?? children[0];
    const homework = selected.classRoomId
      ? await prisma.homework.findMany({
          where: { schoolId, classRoomId: selected.classRoomId },
          orderBy: { dueDate: "desc" },
          take: 60,
          include,
        })
      : [];
    return mobileJson({
      scope: "parent",
      children: children.map((c) => ({ id: c.id, name: c.name })),
      student: { id: selected.id, name: selected.name },
      homework: homework.map(mapHw),
    });
  }

  if (user.role === "TEACHER") {
    const teacher = await prisma.teacher.findUnique({ where: { userId: user.id } });
    if (!teacher || teacher.schoolId !== schoolId) return mobileJson({ scope: "teacher", homework: [] });
    const homework = await prisma.homework.findMany({
      where: {
        schoolId,
        OR: [{ teacherId: teacher.id }, { createdByName: user.name }],
      },
      orderBy: { dueDate: "desc" },
      take: 80,
      include,
    });
    return mobileJson({ scope: "teacher", homework: homework.map(mapHw) });
  }

  if (user.role === "SCHOOL_ADMIN") {
    const homework = await prisma.homework.findMany({
      where: { schoolId },
      orderBy: { dueDate: "desc" },
      take: 100,
      include,
    });
    return mobileJson({ scope: "admin", homework: homework.map(mapHw) });
  }

  return mobileJson({ scope: user.role, homework: [] });
}
