import { prisma } from "@/lib/prisma";
import { getMobileUser, mobileJson } from "@/lib/mobile";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

/**
 * GET /api/mobile/children
 * لولي الأمر فقط: قائمة الأبناء.
 */
export async function GET(request: Request) {
  const auth = await getMobileUser(request);
  if (!auth.user) return auth.response;
  const user = auth.user;

  if (user.role !== "PARENT") {
    return mobileJson({ children: [] }, 200);
  }
  const schoolId = user.schoolId!;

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
  const ids = children.map((c) => c.id);

  const [attendance, grades, invoices] = await Promise.all([
    ids.length
      ? prisma.attendance.findMany({ where: { schoolId, studentId: { in: ids } }, select: { studentId: true, status: true } })
      : Promise.resolve([]),
    ids.length
      ? prisma.grade.findMany({
          where: { schoolId, studentId: { in: ids }, exam: { published: true } },
          select: { studentId: true, score: true, exam: { select: { maxScore: true } } },
        })
      : Promise.resolve([]),
    ids.length
      ? prisma.invoice.findMany({
          where: { schoolId, studentId: { in: ids } },
          select: { studentId: true, amount: true, paidAmount: true },
        })
      : Promise.resolve([]),
  ]);

  return mobileJson({
    children: children.map((c) => {
      const att = attendance.filter((a) => a.studentId === c.id);
      const present = att.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
      const gr = grades.filter((g) => g.studentId === c.id);
      const avg = gr.length
        ? Math.round(gr.reduce((s, g) => s + (g.score / (g.exam.maxScore || 100)) * 100, 0) / gr.length)
        : null;
      const inv = invoices.filter((i) => i.studentId === c.id);
      const totalFees = inv.reduce((s, i) => s + i.amount, 0);
      const paidFees = inv.reduce((s, i) => s + i.paidAmount, 0);
      return {
        id: c.id,
        name: c.name,
        studentNo: c.studentNo,
        status: c.status,
        classRoom: c.classRoom ? `${c.classRoom.gradeLevel.name} - ${c.classRoom.name}` : null,
        enrollDate: formatDate(c.enrollDate),
        attendanceRate: att.length ? Math.round((present / att.length) * 100) : 0,
        presentDays: present,
        absentDays: att.filter((a) => a.status === "ABSENT").length,
        attendanceRecords: att.length,
        publishedGrades: gr.length,
        averagePercent: avg,
        totalFees,
        paidFees,
        remainingFees: Math.max(totalFees - paidFees, 0),
      };
    }),
  });
}
