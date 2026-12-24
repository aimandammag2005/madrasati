import { prisma } from "@/lib/prisma";
import { getMobileUser, mobileError, mobileJson } from "@/lib/mobile";
import { formatDate, classLabel } from "@/lib/utils";

export const dynamic = "force-dynamic";

/**
 * GET /api/mobile/results?childId=...
 * الطالب: نتائجه المنشورة. ولي الأمر: نتائج أبنائه المنشورة.
 */
export async function GET(request: Request) {
  const auth = await getMobileUser(request);
  if (!auth.user) return auth.response;
  const user = auth.user;
  const schoolId = user.schoolId!;
  const { searchParams } = new URL(request.url);
  const childId = searchParams.get("childId") ?? "";

  type Target = { id: string; name: string; studentNo: string; className: string | null };
  let targets: Target[] = [];

  if (user.role === "STUDENT") {
    const student = await prisma.student.findFirst({
      where: { schoolId, userId: user.id },
      include: { classRoom: { include: { gradeLevel: { select: { name: true } } } } },
    });
    if (student) {
      targets = [
        {
          id: student.id,
          name: student.name,
          studentNo: student.studentNo,
          className: student.classRoom ? classLabel(student.classRoom) : null,
        },
      ];
    }
  } else if (user.role === "PARENT") {
    const parent = await prisma.parent.findFirst({
      where: { schoolId, userId: user.id },
      include: {
        students: {
          orderBy: { name: "asc" },
          include: { classRoom: { include: { gradeLevel: { select: { name: true } } } } },
        },
      },
    });
    targets = (parent?.students ?? []).map((s) => ({
      id: s.id,
      name: s.name,
      studentNo: s.studentNo,
      className: s.classRoom ? classLabel(s.classRoom) : null,
    }));
  } else {
    return mobileError("هذه الخدمة متاحة للطلاب وأولياء الأمور فقط.", 403);
  }

  if (targets.length === 0) {
    return mobileJson({
      children: [],
      student: null,
      summary: { averagePercent: 0, totalExams: 0, highest: 0, lowest: 0, passed: 0 },
      results: [],
    });
  }

  const selected = targets.find((t) => t.id === childId) ?? targets[0];

  const grades = await prisma.grade.findMany({
    where: { schoolId, studentId: selected.id, exam: { published: true, schoolId } },
    include: { exam: { include: { subject: { select: { name: true } } } } },
    orderBy: { exam: { date: "desc" } },
  });

  const results = grades.map((g) => {
    const pct = Math.round((g.score / (g.exam.maxScore || 100)) * 100);
    return {
      id: g.id,
      examTitle: g.exam.title,
      subject: g.exam.subject.name,
      examType: g.exam.type,
      date: formatDate(g.exam.date),
      score: g.score,
      maxScore: g.exam.maxScore,
      percent: pct,
      note: g.note,
    };
  });

  const percents = results.map((r) => r.percent);
  const average = percents.length ? Math.round(percents.reduce((a, b) => a + b, 0) / percents.length) : 0;

  return mobileJson({
    children: targets.map((t) => ({ id: t.id, name: t.name, studentNo: t.studentNo, classRoom: t.className })),
    student: { id: selected.id, name: selected.name, studentNo: selected.studentNo, classRoom: selected.className },
    summary: {
      averagePercent: average,
      totalExams: results.length,
      highest: percents.length ? Math.max(...percents) : 0,
      lowest: percents.length ? Math.min(...percents) : 0,
      passed: percents.filter((p) => p >= 60).length,
    },
    results,
  });
}
