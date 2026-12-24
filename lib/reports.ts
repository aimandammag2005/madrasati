import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";
import {
  REPORT_TYPES,
  ATTENDANCE_STATUS,
  INVOICE_STATUS,
  EXAM_TYPES,
  STUDENT_STATUS,
  PLAN_MAP,
  SCHOOL_STATUS,
} from "@/lib/constants";
import { formatDate, formatMoney, classLabel, percent, gradeLetter } from "@/lib/utils";

export type ReportCell = string | number;

export type ReportSummaryItem = {
  label: string;
  value: string;
  tone?: "brand" | "sky" | "violet" | "amber" | "rose" | "emerald" | "slate";
};

export type ReportResult = {
  type: string;
  title: string;
  subtitle: string;
  headers: string[];
  rows: ReportCell[][];
  summary: ReportSummaryItem[];
  generatedAt: Date;
};

export type ExportTable = {
  filename: string;
  headers: string[];
  rows: ReportCell[][];
};

export function allowedReportTypes(role: string) {
  return REPORT_TYPES.filter((r) => (r.roles as readonly string[]).includes(role));
}

export function canAccessReport(role: string, type: string) {
  const report = REPORT_TYPES.find((r) => r.code === type);
  if (!report) return false;
  return (report.roles as readonly string[]).includes(role);
}

async function getTeacherScope(schoolId: string, userId: string) {
  const teacher = await prisma.teacher.findUnique({ where: { userId } });
  if (!teacher || teacher.schoolId !== schoolId) return null;
  const slots = await prisma.timetableSlot.findMany({
    where: { schoolId, teacherId: teacher.id },
    select: { classRoomId: true },
    distinct: ["classRoomId"],
  });
  return { teacherId: teacher.id, classIds: slots.map((s) => s.classRoomId) };
}

type PerformanceStudent = {
  id: string;
  studentNo: string;
  name: string;
  classRoom: { name: string; gradeLevel: { name: string } | null } | null;
  avgPct: number | null;
  attTotal: number;
  attRate: number | null;
  gradeCount: number;
};

/**
 * يحسب متوسط الدرجات ونسبة الحضور لكل طالب نشط باستخدام استعلامات مسطّحة
 * وتجميع على مستوى قاعدة البيانات (بدلاً من تحميل كل سجلات الدرجات والحضور متداخلة).
 */
async function loadPerformanceStudents(schoolId: string, publishedOnly = false): Promise<PerformanceStudent[]> {
  const [students, exams, grades, attendanceGroups] = await Promise.all([
    prisma.student.findMany({
      where: { schoolId, status: "ACTIVE" },
      orderBy: { name: "asc" },
      select: {
        id: true,
        studentNo: true,
        name: true,
        classRoom: { select: { name: true, gradeLevel: { select: { name: true } } } },
      },
    }),
    prisma.exam.findMany({
      where: { schoolId, ...(publishedOnly ? { published: true } : {}) },
      select: { id: true, maxScore: true },
    }),
    prisma.grade.findMany({
      where: { schoolId, ...(publishedOnly ? { exam: { published: true } } : {}) },
      select: { studentId: true, examId: true, score: true },
    }),
    prisma.attendance.groupBy({
      by: ["studentId", "status"],
      where: { schoolId, student: { status: "ACTIVE" } },
      _count: { _all: true },
    }),
  ]);

  const maxScoreByExam = new Map(exams.map((e) => [e.id, e.maxScore > 0 ? e.maxScore : 100]));
  const gradeAgg = new Map<string, { sum: number; count: number }>();
  for (const grade of grades) {
    const max = maxScoreByExam.get(grade.examId) ?? 100;
    const agg = gradeAgg.get(grade.studentId) ?? { sum: 0, count: 0 };
    agg.sum += (grade.score / max) * 100;
    agg.count += 1;
    gradeAgg.set(grade.studentId, agg);
  }

  const attAgg = new Map<string, { total: number; present: number }>();
  for (const row of attendanceGroups) {
    const count = row._count._all;
    const agg = attAgg.get(row.studentId) ?? { total: 0, present: 0 };
    agg.total += count;
    if (row.status === "PRESENT" || row.status === "LATE") agg.present += count;
    attAgg.set(row.studentId, agg);
  }

  return students.map((student) => {
    const gradeStats = gradeAgg.get(student.id);
    const attStats = attAgg.get(student.id);
    const avgPct = gradeStats && gradeStats.count > 0 ? Math.round(gradeStats.sum / gradeStats.count) : null;
    const attTotal = attStats?.total ?? 0;
    return {
      ...student,
      avgPct,
      attTotal,
      attRate: attTotal > 0 ? percent(attStats?.present ?? 0, attTotal) : null,
      gradeCount: gradeStats?.count ?? 0,
    };
  });
}

export async function buildSchoolReport(user: SessionUser, type: string): Promise<ReportResult> {
  if (!canAccessReport(user.role, type)) {
    throw new Error("FORBIDDEN");
  }
  const schoolId = user.schoolId;
  if (!schoolId) throw new Error("FORBIDDEN");

  const generatedAt = new Date();
  const schoolName = user.schoolName ?? "المدرسة";
  const base = { type, generatedAt };

  // ───────────────────────── تقرير الطلاب ─────────────────────────
  if (type === "students") {
    const students = await prisma.student.findMany({
      where: { schoolId },
      orderBy: { name: "asc" },
      include: {
        classRoom: { include: { gradeLevel: true } },
        parent: { select: { name: true, phone: true } },
      },
    });
    const activeCount = students.filter((s) => s.status === "ACTIVE").length;
    const maleCount = students.filter((s) => s.gender === "M").length;
    const classCount = new Set(students.map((s) => s.classRoomId).filter(Boolean)).size;
    return {
      ...base,
      title: "تقرير الطلاب",
      subtitle: `${schoolName} · جميع الطلاب المسجلين (${students.length})`,
      headers: [
        "رقم الطالب",
        "اسم الطالب",
        "الفصل الدراسي",
        "الجنس",
        "ولي الأمر",
        "جوال ولي الأمر",
        "حالة الطالب",
        "تاريخ التسجيل",
      ],
      rows: students.map((s) => [
        s.studentNo,
        s.name,
        classLabel(s.classRoom),
        s.gender === "F" ? "أنثى" : "ذكر",
        s.guardianName ?? s.parent?.name ?? "—",
        s.guardianPhone ?? s.parent?.phone ?? "—",
        STUDENT_STATUS[s.status]?.label ?? s.status,
        formatDate(s.enrollDate),
      ]),
      summary: [
        { label: "إجمالي الطلاب", value: students.length.toLocaleString("en-US"), tone: "brand" },
        { label: "الطلاب النشطون", value: activeCount.toLocaleString("en-US"), tone: "emerald" },
        { label: "البنين / البنات", value: `${maleCount} / ${students.length - maleCount}`, tone: "sky" },
        { label: "الفصول الدراسية", value: classCount.toLocaleString("en-US"), tone: "violet" },
      ],
    };
  }

  // ───────────────────────── تقرير المعلمين ─────────────────────────
  if (type === "teachers") {
    const teachers = await prisma.teacher.findMany({
      where: { schoolId },
      orderBy: { employeeNo: "asc" },
      include: { user: { select: { name: true, email: true, phone: true } }, subject: { select: { name: true } } },
    });
    const totalSalaries = teachers.reduce((sum, t) => sum + (t.salary ?? 0), 0);
    const avgSalary = teachers.length ? Math.round(totalSalaries / teachers.length) : 0;
    const subjectCount = new Set(teachers.map((t) => t.subjectId).filter(Boolean)).size;
    return {
      ...base,
      title: "تقرير المعلمين",
      subtitle: `${schoolName} · الهيئة التعليمية (${teachers.length})`,
      headers: [
        "الرقم الوظيفي",
        "اسم المعلم",
        "البريد الإلكتروني",
        "المادة",
        "المؤهل",
        "الجوال",
        "تاريخ التعيين",
        "الراتب الشهري",
      ],
      rows: teachers.map((t) => [
        t.employeeNo,
        t.user.name,
        t.user.email,
        t.subject?.name ?? "—",
        t.qualification ?? "—",
        t.phone ?? t.user.phone ?? "—",
        t.hireDate ? formatDate(t.hireDate) : "—",
        t.salary ? formatMoney(t.salary) : "—",
      ]),
      summary: [
        { label: "إجمالي المعلمين", value: teachers.length.toLocaleString("en-US"), tone: "brand" },
        { label: "المواد المسندة", value: subjectCount.toLocaleString("en-US"), tone: "sky" },
        { label: "إجمالي الرواتب الشهرية", value: formatMoney(totalSalaries), tone: "violet" },
        { label: "متوسط الراتب", value: formatMoney(avgSalary), tone: "amber" },
      ],
    };
  }

  // ───────────────────────── تقرير الحضور ─────────────────────────
  if (type === "attendance") {
    let teacherClassIds: string[] | null = null;
    if (user.role === "TEACHER") {
      const scope = await getTeacherScope(schoolId, user.id);
      teacherClassIds = scope?.classIds ?? [];
    }
    const records =
      teacherClassIds && teacherClassIds.length === 0
        ? []
        : await prisma.attendance.findMany({
            where: {
              schoolId,
              ...(teacherClassIds ? { student: { classRoomId: { in: teacherClassIds } } } : {}),
            },
            orderBy: [{ date: "desc" }, { student: { name: "asc" } }],
            take: 1000,
            include: { student: { include: { classRoom: { include: { gradeLevel: true } } } } },
          });
    const present = records.filter((r) => r.status === "PRESENT").length;
    const late = records.filter((r) => r.status === "LATE").length;
    const absent = records.filter((r) => r.status === "ABSENT").length;
    const excused = records.filter((r) => r.status === "EXCUSED").length;
    const attendRate = percent(present + late, records.length);
    return {
      ...base,
      title: "تقرير الحضور والغياب",
      subtitle:
        user.role === "TEACHER"
          ? `${schoolName} · ${user.name} · فصولك المسندة (${records.length} سجلاً)`
          : `${schoolName} · أحدث ${records.length} سجل حضور`,
      headers: ["التاريخ", "الطالب", "الفصل الدراسي", "الحالة", "ملاحظة", "سجّله"],
      rows: records.map((r) => [
        formatDate(r.date),
        r.student.name,
        classLabel(r.student.classRoom),
        ATTENDANCE_STATUS[r.status]?.label ?? r.status,
        r.note ?? "—",
        r.recordedByName ?? "—",
      ]),
      summary: [
        { label: "إجمالي السجلات", value: records.length.toLocaleString("en-US"), tone: "brand" },
        { label: "نسبة الحضور", value: `${attendRate}%`, tone: "emerald" },
        { label: "حاضر / متأخر", value: `${present} / ${late}`, tone: "sky" },
        { label: "غياب / بعذر", value: `${absent} / ${excused}`, tone: absent > 0 ? "rose" : "violet" },
      ],
    };
  }

  // ───────────────────────── تقرير الغياب ─────────────────────────
  if (type === "absences") {
    let studentWhere: { studentId?: { in: string[] }; student?: { classRoomId: { in: string[] } } } = {};
    let scopeLabel = "";
    if (user.role === "PARENT") {
      const parent = await prisma.parent.findFirst({
        where: { schoolId, userId: user.id },
        include: { students: { select: { id: true, name: true } } },
      });
      const childIds = parent?.students.map((s) => s.id) ?? [];
      if (childIds.length === 0) {
        return {
          ...base,
          title: "تقرير الغياب",
          subtitle: `${schoolName} · لا يوجد أبناء مرتبطون بحسابك`,
          headers: ["التاريخ", "الطالب", "الفصل الدراسي", "نوع الغياب", "ملاحظة", "سجّله"],
          rows: [],
          summary: [
            { label: "إجمالي حالات الغياب", value: "0", tone: "brand" },
            { label: "غياب بدون عذر", value: "0", tone: "rose" },
            { label: "غياب بعذر", value: "0", tone: "sky" },
            { label: "الأبناء", value: "0", tone: "violet" },
          ],
        };
      }
      studentWhere = { studentId: { in: childIds } };
      scopeLabel = parent?.students.map((s) => s.name).join("، ") ?? "";
    } else if (user.role === "TEACHER") {
      const scope = await getTeacherScope(schoolId, user.id);
      const classIds = scope?.classIds ?? [];
      if (classIds.length === 0) {
        return {
          ...base,
          title: "تقرير الغياب",
          subtitle: `${schoolName} · ${user.name} · لا توجد فصول مسندة`,
          headers: ["التاريخ", "الطالب", "الفصل الدراسي", "نوع الغياب", "ملاحظة", "سجّله"],
          rows: [],
          summary: [
            { label: "إجمالي حالات الغياب", value: "0", tone: "brand" },
            { label: "غياب بدون عذر", value: "0", tone: "rose" },
            { label: "غياب بعذر", value: "0", tone: "sky" },
            { label: "الطلاب المتأثرون", value: "0", tone: "violet" },
          ],
        };
      }
      studentWhere = { student: { classRoomId: { in: classIds } } };
      scopeLabel = `فصول ${user.name}`;
    }

    const records = await prisma.attendance.findMany({
      where: { schoolId, status: { in: ["ABSENT", "EXCUSED"] }, ...studentWhere },
      orderBy: [{ date: "desc" }, { student: { name: "asc" } }],
      take: 800,
      include: { student: { include: { classRoom: { include: { gradeLevel: true } } } } },
    });
    const unexcused = records.filter((r) => r.status === "ABSENT").length;
    const excused = records.filter((r) => r.status === "EXCUSED").length;
    const affected = new Set(records.map((r) => r.studentId)).size;
    return {
      ...base,
      title: "تقرير الغياب",
      subtitle:
        user.role === "PARENT"
          ? `${schoolName} · أبناؤك: ${scopeLabel} · ${records.length} حالة غياب`
          : user.role === "TEACHER"
            ? `${schoolName} · ${scopeLabel} · ${records.length} حالة غياب`
            : `${schoolName} · ${records.length} حالة غياب مسجلة`,
      headers: ["التاريخ", "الطالب", "الفصل الدراسي", "نوع الغياب", "ملاحظة", "سجّله"],
      rows: records.map((r) => [
        formatDate(r.date),
        r.student.name,
        classLabel(r.student.classRoom),
        r.status === "EXCUSED" ? "غياب بعذر" : "غياب بدون عذر",
        r.note ?? "—",
        r.recordedByName ?? "—",
      ]),
      summary: [
        { label: "إجمالي حالات الغياب", value: records.length.toLocaleString("en-US"), tone: "brand" },
        { label: "غياب بدون عذر", value: unexcused.toLocaleString("en-US"), tone: "rose" },
        { label: "غياب بعذر", value: excused.toLocaleString("en-US"), tone: "sky" },
        { label: "الطلاب المتأثرون", value: affected.toLocaleString("en-US"), tone: "violet" },
      ],
    };
  }

  // ───────────────────────── تقرير الدرجات ─────────────────────────
  if (type === "grades") {
    let where: Prisma.GradeWhereInput = { schoolId };
    if (user.role === "TEACHER") {
      const scope = await getTeacherScope(schoolId, user.id);
      const classIds = scope?.classIds ?? [];
      where = {
        schoolId,
        OR: [
          { exam: { classRoomId: { in: classIds } } },
          { exam: { createdById: user.id } },
        ],
      };
    }
    const grades = await prisma.grade.findMany({
      where,
      orderBy: [{ exam: { date: "desc" } }, { student: { name: "asc" } }],
      take: 1200,
      include: {
        exam: { include: { subject: true, classRoom: { include: { gradeLevel: true } } } },
        student: { select: { name: true, studentNo: true } },
      },
    });
    const percents = grades.map((g) => (g.score / (g.exam.maxScore || 100)) * 100);
    const avgPct = percents.length ? Math.round(percents.reduce((s, v) => s + v, 0) / percents.length) : 0;
    const passed = percents.filter((p) => p >= 60).length;
    const published = grades.filter((g) => g.exam.published).length;
    const examCount = new Set(grades.map((g) => g.examId)).size;
    return {
      ...base,
      title: "تقرير الدرجات",
      subtitle:
        user.role === "TEACHER"
          ? `${schoolName} · ${user.name} · درجات اختبارات فصولك`
          : `${schoolName} · جميع درجات الاختبارات`,
      headers: ["الاختبار", "النوع", "المادة", "الفصل", "تاريخ الاختبار", "الطالب", "الدرجة", "النسبة", "التقدير", "الحالة"],
      rows: grades.map((g) => {
        const pct = Math.round((g.score / (g.exam.maxScore || 100)) * 100);
        return [
          g.exam.title,
          EXAM_TYPES[g.exam.type] ?? g.exam.type,
          g.exam.subject.name,
          classLabel(g.exam.classRoom),
          formatDate(g.exam.date),
          g.student.name,
          `${g.score} / ${g.exam.maxScore}`,
          `${pct}%`,
          gradeLetter(g.score, g.exam.maxScore).label,
          g.exam.published ? "منشورة" : "غير منشورة",
        ];
      }),
      summary: [
        { label: "عدد الاختبارات", value: examCount.toLocaleString("en-US"), tone: "brand" },
        { label: "الدرجات المدخلة", value: grades.length.toLocaleString("en-US"), tone: "sky" },
        { label: "المتوسط العام", value: `${avgPct}%`, tone: "violet" },
        { label: "نسبة النجاح", value: `${percent(passed, percents.length)}%`, tone: "emerald" },
      ] satisfies ReportSummaryItem[],
    };
  }

  // ───────────────────────── تقرير أداء الطلاب ─────────────────────────
  if (type === "performance") {
    const computed = (await loadPerformanceStudents(schoolId)).sort(
      (a, b) => (b.avgPct ?? -1) - (a.avgPct ?? -1)
    );
    const withGrades = computed.filter((c) => c.avgPct !== null);
    const overallAvg = withGrades.length ? Math.round(withGrades.reduce((sum, c) => sum + (c.avgPct ?? 0), 0) / withGrades.length) : 0;
    const overallAtt = computed.filter((c) => c.attRate !== null);
    const avgAtt = overallAtt.length ? Math.round(overallAtt.reduce((sum, c) => sum + (c.attRate ?? 0), 0) / overallAtt.length) : 0;
    const top = computed[0];
    return {
      ...base,
      title: "تقرير أداء الطلاب",
      subtitle: `${schoolName} · تحليل شامل للتحصيل الدراسي والحضور (${computed.length} طالباً نشطاً)`,
      headers: ["الترتيب", "رقم الطالب", "اسم الطالب", "الفصل", "عدد الاختبارات", "المتوسط", "التقدير", "نسبة الحضور", "المستوى"],
      rows: computed.map((c, idx) => [
        idx + 1,
        c.studentNo,
        c.name,
        classLabel(c.classRoom),
        c.gradeCount,
        c.avgPct !== null ? `${c.avgPct}%` : "—",
        c.avgPct !== null ? gradeLetter(c.avgPct).label : "—",
        c.attRate !== null ? `${c.attRate}%` : "—",
        c.avgPct === null
          ? "بانتظار النتائج"
          : c.avgPct >= 90
            ? "متفوق"
            : c.avgPct >= 75
              ? "جيد جداً"
              : c.avgPct >= 60
                ? "مقبول"
                : "يحتاج دعماً",
      ]),
      summary: [
        { label: "الطلاب النشطون", value: computed.length.toLocaleString("en-US"), tone: "brand" },
        { label: "المتوسط العام", value: `${overallAvg}%`, tone: "violet" },
        { label: "متوسط الحضور", value: `${avgAtt}%`, tone: "sky" },
        { label: "الأول على المدرسة", value: top ? `${top.name} (${top.avgPct ?? 0}%)` : "—", tone: "emerald" },
      ],
    };
  }

  // ───────────────────────── تقرير الرسوم والفواتير ─────────────────────────
  if (type === "fees") {
    const invoices = await prisma.invoice.findMany({
      where: { schoolId },
      orderBy: { dueDate: "desc" },
      include: { student: { include: { classRoom: { include: { gradeLevel: true } } } } },
      take: 1500,
    });
    const total = invoices.reduce((s, i) => s + i.amount, 0);
    const paid = invoices.reduce((s, i) => s + i.paidAmount, 0);
    const remaining = Math.max(total - paid, 0);
    const now = new Date();
    const todayUTC = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    const overdue = invoices.filter((i) => i.status !== "PAID" && new Date(i.dueDate) < todayUTC).length;
    return {
      ...base,
      title: "تقرير الرسوم والفواتير",
      subtitle: `${schoolName} · ${invoices.length} فاتورة صادرة`,
      headers: ["الفاتورة", "الطالب", "الفصل", "تاريخ الاستحقاق", "المبلغ", "المسدّد", "المتبقي", "الحالة"],
      rows: invoices.map((i) => [
        i.title,
        i.student.name,
        classLabel(i.student.classRoom),
        formatDate(i.dueDate),
        formatMoney(i.amount),
        formatMoney(i.paidAmount),
        formatMoney(Math.max(i.amount - i.paidAmount, 0)),
        INVOICE_STATUS[i.status]?.label ?? i.status,
      ]),
      summary: [
        { label: "إجمالي الفواتير", value: formatMoney(total), tone: "brand" },
        { label: "المحصّل", value: formatMoney(paid), tone: "emerald" },
        { label: "المتبقي", value: formatMoney(remaining), tone: "amber" },
        { label: "نسبة التحصيل", value: `${percent(paid, total)}%`, tone: "violet" },
      ],
    };
  }

  // ───────────────────────── تقرير المصروفات ─────────────────────────
  if (type === "expenses") {
    const expenses = await prisma.expense.findMany({
      where: { schoolId },
      orderBy: { date: "desc" },
      take: 1500,
    });
    const total = expenses.reduce((s, e) => s + e.amount, 0);
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1));
    const yearStart = new Date(Date.UTC(now.getFullYear(), 0, 1));
    const monthTotal = expenses.filter((e) => new Date(e.date) >= monthStart).reduce((s, e) => s + e.amount, 0);
    const yearTotal = expenses.filter((e) => new Date(e.date) >= yearStart).reduce((s, e) => s + e.amount, 0);
    const byCategory = new Map<string, number>();
    for (const e of expenses) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount);
    const topCategory = Array.from(byCategory.entries()).sort((a, b) => b[1] - a[1])[0];
    return {
      ...base,
      title: "تقرير المصروفات",
      subtitle: `${schoolName} · ${expenses.length} عملية مصروف`,
      headers: ["التاريخ", "البيان", "البند", "المبلغ", "ملاحظات", "سجّله"],
      rows: expenses.map((e) => [
        formatDate(e.date),
        e.title,
        e.category,
        formatMoney(e.amount),
        e.note ?? "—",
        e.recordedByName ?? "—",
      ]),
      summary: [
        { label: "إجمالي المصروفات", value: formatMoney(total), tone: "rose" },
        { label: "مصروفات الشهر", value: formatMoney(monthTotal), tone: "amber" },
        { label: "مصروفات العام", value: formatMoney(yearTotal), tone: "brand" },
        { label: "أعلى بند", value: topCategory ? `${topCategory[0]} (${formatMoney(topCategory[1])})` : "—", tone: "violet" },
      ],
    };
  }

  // ───────────────────────── تقرير الشهادات والتقديرات ─────────────────────────
  if (type === "certificates") {
    const computed = (await loadPerformanceStudents(schoolId, true)).sort(
      (a, b) => (b.avgPct ?? -1) - (a.avgPct ?? -1)
    );
    const graded = computed.filter((c) => c.avgPct !== null);
    const eligible = graded.filter((c) => (c.avgPct ?? 0) >= 60).length;
    const excellent = graded.filter((c) => (c.avgPct ?? 0) >= 90).length;
    const needSupport = graded.filter((c) => (c.avgPct ?? 0) < 60).length;
    return {
      ...base,
      title: "تقرير الشهادات والتقديرات",
      subtitle: `${schoolName} · ${computed.length} طالباً نشطاً · النتائج المنشورة فقط`,
      headers: ["#", "رقم الطالب", "اسم الطالب", "الفصل", "الاختبارات المنشورة", "المتوسط", "التقدير", "الحضور", "التوصية"],
      rows: computed.map((c, idx) => {
        const letter = c.avgPct !== null ? gradeLetter(c.avgPct) : null;
        const recommendation =
          c.avgPct === null
            ? "بانتظار نشر النتائج"
            : c.avgPct >= 90
              ? "شهادة تقدير — ممتاز"
              : c.avgPct >= 60
                ? "شهادة نجاح وترقية"
                : "يحتاج خطة دعم";
        return [
          idx + 1,
          c.studentNo,
          c.name,
          classLabel(c.classRoom),
          c.gradeCount,
          c.avgPct !== null ? `${c.avgPct}%` : "—",
          letter?.label ?? "—",
          c.attRate !== null ? `${c.attRate}%` : "—",
          recommendation,
        ];
      }),
      summary: [
        { label: "الطلاب النشطون", value: computed.length.toLocaleString("en-US"), tone: "brand" },
        { label: "مستحقو الشهادة", value: eligible.toLocaleString("en-US"), tone: "emerald" },
        { label: "تقدير ممتاز", value: excellent.toLocaleString("en-US"), tone: "violet" },
        { label: "بحاجة إلى دعم", value: needSupport.toLocaleString("en-US"), tone: needSupport > 0 ? "rose" : "sky" },
      ],
    };
  }

  throw new Error("UNKNOWN_REPORT");
}

// ═════════════════════════ تقارير المنصة (لمدير المنصة فقط) ═════════════════════════

async function buildPlatformSchoolsTable(): Promise<ExportTable> {
  const [schools, payments] = await Promise.all([
    prisma.school.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { students: true, teachers: true, users: true, classes: true } },
        users: { where: { role: "SCHOOL_ADMIN" }, select: { name: true, email: true }, take: 1 },
      },
    }),
    prisma.subscriptionPayment.groupBy({ by: ["schoolId"], _sum: { amount: true } }),
  ]);
  const paidMap = new Map(payments.map((p) => [p.schoolId, p._sum.amount ?? 0]));
  return {
    filename: "platform-schools",
    headers: [
      "اسم المدرسة",
      "المدينة",
      "المرحلة",
      "مدير المدرسة",
      "بريد المدير",
      "الباقة",
      "حالة المدرسة",
      "تاريخ التسجيل",
      "بداية الاشتراك",
      "نهاية الاشتراك",
      "حد الطلاب",
      "عدد الطلاب",
      "عدد المعلمين",
      "عدد الفصول",
      "عدد المستخدمين",
      "إجمالي المدفوعات",
    ],
    rows: schools.map((s) => [
      s.name,
      s.city,
      s.stage ?? "—",
      s.users[0]?.name ?? "—",
      s.users[0]?.email ?? "—",
      PLAN_MAP[s.plan]?.name ?? s.plan,
      SCHOOL_STATUS[s.status]?.label ?? s.status,
      formatDate(s.createdAt),
      s.subscriptionStart ? formatDate(s.subscriptionStart) : "—",
      s.subscriptionEnd ? formatDate(s.subscriptionEnd) : "—",
      s.maxStudents,
      s._count.students,
      s._count.teachers,
      s._count.classes,
      s._count.users,
      paidMap.get(s.id) ?? 0,
    ]),
  };
}

async function buildPlatformRevenueTable(): Promise<ExportTable> {
  const payments = await prisma.subscriptionPayment.findMany({
    orderBy: { paidAt: "desc" },
    include: { school: { select: { name: true, city: true } } },
  });
  return {
    filename: "platform-revenue",
    headers: ["#", "تاريخ الدفع", "المدرسة", "المدينة", "الباقة", "الفترة", "المبلغ (ر.س)", "ملاحظة"],
    rows: payments.map((p, idx) => [
      idx + 1,
      formatDate(p.paidAt),
      p.school.name,
      p.school.city,
      PLAN_MAP[p.plan]?.name ?? p.plan,
      p.period,
      p.amount,
      p.note ?? "—",
    ]),
  };
}

export async function buildPlatformExportTable(type: string): Promise<ExportTable> {
  if (type === "platform_schools") return buildPlatformSchoolsTable();
  if (type === "platform_revenue") return buildPlatformRevenueTable();
  throw new Error("UNKNOWN_REPORT");
}

export async function buildExportTable(user: SessionUser, type: string): Promise<ExportTable> {
  if (type === "platform_schools" || type === "platform_revenue") {
    if (user.role !== "PLATFORM_ADMIN") throw new Error("FORBIDDEN");
    return buildPlatformExportTable(type);
  }
  const report = await buildSchoolReport(user, type);
  return { filename: report.type, headers: report.headers, rows: report.rows };
}
