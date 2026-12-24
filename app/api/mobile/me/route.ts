import { prisma } from "@/lib/prisma";
import { getMobileUser, mobileJson } from "@/lib/mobile";
import { ROLE_LABELS, PLAN_MAP } from "@/lib/constants";

export const dynamic = "force-dynamic";

/**
 * GET /api/mobile/me
 * يعيد بيانات المستخدم الحالي وروابط ملفه (طالب / معلم / ولي أمر).
 */
export async function GET(request: Request) {
  const auth = await getMobileUser(request);
  if (!auth.user) return auth.response;
  const user = auth.user;

  const [teacher, student, parent, unreadCount] = await Promise.all([
    user.role === "TEACHER"
      ? prisma.teacher.findUnique({
          where: { userId: user.id },
          include: { subject: { select: { name: true } } },
        })
      : Promise.resolve(null),
    user.role === "STUDENT"
      ? prisma.student.findFirst({
          where: { schoolId: user.schoolId ?? undefined, userId: user.id },
          include: {
            classRoom: { include: { gradeLevel: { select: { name: true } } } },
          },
        })
      : Promise.resolve(null),
    user.role === "PARENT"
      ? prisma.parent.findFirst({
          where: { schoolId: user.schoolId ?? undefined, userId: user.id },
          include: { students: { select: { id: true, name: true } } },
        })
      : Promise.resolve(null),
    prisma.notification.count({ where: { userId: user.id, read: false } }),
  ]);

  const plan = user.schoolPlan ? PLAN_MAP[user.schoolPlan] : null;

  return mobileJson({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      roleLabel: ROLE_LABELS[user.role] ?? user.role,
      schoolId: user.schoolId,
      schoolName: user.schoolName,
      schoolPlan: plan?.name ?? null,
    },
    profile: {
      teacherId: teacher?.id ?? null,
      teacherSubject: teacher?.subject?.name ?? null,
      studentId: student?.id ?? null,
      studentNo: student?.studentNo ?? null,
      studentClass: student?.classRoom
        ? `${student.classRoom.gradeLevel.name} - ${student.classRoom.name}`
        : null,
      parentId: parent?.id ?? null,
      childrenCount: parent?.students.length ?? 0,
    },
    unreadNotifications: unreadCount,
  });
}
