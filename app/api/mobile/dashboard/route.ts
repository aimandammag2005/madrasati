import { prisma } from "@/lib/prisma";
import { getMobileUser, mobileJson } from "@/lib/mobile";
import { formatDate, formatMoney, percent } from "@/lib/utils";
import { PLAN_MAP, STUDENT_STATUS } from "@/lib/constants";

export const dynamic = "force-dynamic";

type MobileStat = { label: string; value: string; hint?: string; tone?: string };
type MobileItem = { id: string; title: string; subtitle?: string; badge?: string; date?: string | null };
type DashboardPayload = {
  role: string;
  stats: MobileStat[];
  itemsTitle: string;
  items: MobileItem[];
};

/**
 * GET /api/mobile/dashboard
 * ملخص لوحة التحكم وفق دور المستخدم.
 */
export async function GET(request: Request) {
  const auth = await getMobileUser(request);
  if (!auth.user) return auth.response;
  const user = auth.user;
  const now = new Date();
  const todayDay = now.getDay();
  const todayStart = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

  if (user.role === "PLATFORM_ADMIN") {
    const [schools, totalStudents, revenueAgg, payments] = await Promise.all([
      prisma.school.findMany({ select: { status: true, plan: true, createdAt: true } }),
      prisma.student.count(),
      prisma.subscriptionPayment.aggregate({ _sum: { amount: true }, _count: { _all: true } }),
      prisma.subscriptionPayment.findMany({
        orderBy: { paidAt: "desc" },
        take: 5,
        include: { school: { select: { name: true } } },
      }),
    ]);
    const active = schools.filter((s) => s.status === "ACTIVE").length;
    const pending = schools.filter((s) => s.status === "PENDING").length;
    const payload: DashboardPayload = {
      role: user.role,
      stats: [
        { label: "إجمالي المدارس", value: schools.length.toLocaleString("en-US"), hint: `${active} نشطة`, tone: "brand" },
        { label: "طلبات معلقة", value: pending.toLocaleString("en-US"), hint: "بانتظار الموافقة", tone: "amber" },
        { label: "إجمالي الطلاب", value: totalStudents.toLocaleString("en-US"), hint: "على مستوى المنصة", tone: "sky" },
        {
          label: "إيرادات الاشتراكات",
          value: formatMoney(revenueAgg._sum.amount ?? 0),
          hint: `${revenueAgg._count._all} دفعة`,
          tone: "violet",
        },
      ],
      itemsTitle: "أحدث دفعات الاشتراك",
      items: payments.map((p) => ({
        id: p.id,
        title: p.school.name,
        subtitle: `${PLAN_MAP[p.plan]?.name ?? p.plan} · ${p.period}`,
        badge: formatMoney(p.amount),
        date: formatDate(p.paidAt),
      })),
    };
    return mobileJson(payload);
  }

  const schoolId = user.schoolId!;

  // ───────────── مدير المدرسة ─────────────
  if (user.role === "SCHOOL_ADMIN") {
    const [studentCount, teacherCount, invoiceAgg, attendance, exams] = await Promise.all([
      prisma.student.count({ where: { schoolId } }),
      prisma.teacher.count({ where: { schoolId } }),
      prisma.invoice.aggregate({ where: { schoolId }, _sum: { amount: true, paidAmount: true } }),
      prisma.attendance.groupBy({ by: ["status"], where: { schoolId }, _count: { _all: true } }),
      prisma.exam.findMany({
        where: { schoolId },
        orderBy: { date: "desc" },
        take: 6,
        include: {
          subject: { select: { name: true } },
          classRoom: { include: { gradeLevel: { select: { name: true } } } },
        },
      }),
    ]);
    const totalAtt = attendance.reduce((s, a) => s + a._count._all, 0);
    const presentAtt = attendance
      .filter((a) => a.status === "PRESENT" || a.status === "LATE")
      .reduce((s, a) => s + a._count._all, 0);
    const totalInv = invoiceAgg._sum.amount ?? 0;
    const paidInv = invoiceAgg._sum.paidAmount ?? 0;
    const payload: DashboardPayload = {
      role: user.role,
      stats: [
        { label: "الطلاب", value: studentCount.toLocaleString("en-US"), hint: "طالباً مسجلاً", tone: "brand" },
        { label: "المعلمون", value: teacherCount.toLocaleString("en-US"), hint: "في الهيئة التعليمية", tone: "sky" },
        { label: "نسبة الحضور", value: `${percent(presentAtt, totalAtt)}%`, hint: `${totalAtt} سجل حضور`, tone: "violet" },
        { label: "نسبة التحصيل", value: `${percent(paidInv, totalInv)}%`, hint: `المحصّل ${formatMoney(paidInv)}`, tone: "amber" },
      ],
      itemsTitle: "أحدث الاختبارات",
      items: exams.map((e) => ({
        id: e.id,
        title: `${e.subject.name} — ${e.title}`,
        subtitle: `${e.classRoom.gradeLevel.name} - ${e.classRoom.name}`,
        badge: e.published ? "منشور" : "مسودة",
        date: formatDate(e.date),
      })),
    };
    return mobileJson(payload);
  }

  // ───────────── المحاسب ─────────────
  if (user.role === "ACCOUNTANT") {
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const [invoiceAgg, unpaidAgg, expenseAgg, payments] = await Promise.all([
      prisma.invoice.aggregate({ where: { schoolId }, _sum: { amount: true, paidAmount: true }, _count: { _all: true } }),
      prisma.invoice.aggregate({
        where: { schoolId, status: { not: "PAID" } },
        _sum: { amount: true, paidAmount: true },
      }),
      prisma.expense.aggregate({ where: { schoolId, date: { gte: monthStart } }, _sum: { amount: true } }),
      prisma.payment.findMany({
        where: { schoolId },
        orderBy: { paidAt: "desc" },
        take: 6,
        include: { invoice: { include: { student: { select: { name: true } } } } },
      }),
    ]);
    const total = invoiceAgg._sum.amount ?? 0;
    const paid = invoiceAgg._sum.paidAmount ?? 0;
    const remaining = Math.max((unpaidAgg._sum.amount ?? 0) - (unpaidAgg._sum.paidAmount ?? 0), 0);
    const payload: DashboardPayload = {
      role: user.role,
      stats: [
        { label: "إجمالي الفواتير", value: formatMoney(total), hint: `${invoiceAgg._count._all} فاتورة`, tone: "brand" },
        { label: "المحصّل", value: formatMoney(paid), hint: `نسبة التحصيل ${percent(paid, total)}%`, tone: "sky" },
        { label: "المتبقي", value: formatMoney(remaining), hint: "مستحقات غير مسددة", tone: "rose" },
        { label: "مصروفات الشهر", value: formatMoney(expenseAgg._sum.amount ?? 0), hint: "الشهر الحالي", tone: "amber" },
      ],
      itemsTitle: "أحدث المدفوعات",
      items: payments.map((p) => ({
        id: p.id,
        title: p.invoice.student.name,
        subtitle: p.invoice.title,
        badge: formatMoney(p.amount),
        date: formatDate(p.paidAt),
      })),
    };
    return mobileJson(payload);
  }

  // ───────────── المعلم ─────────────
  if (user.role === "TEACHER") {
    const teacher = await prisma.teacher.findUnique({ where: { userId: user.id } });
    if (!teacher || teacher.schoolId !== schoolId) {
      return mobileJson({ role: user.role, stats: [], itemsTitle: "جدول اليوم", items: [] });
    }
    const [slots, allSlots, homeworkCount, examCount] = await Promise.all([
      prisma.timetableSlot.findMany({
        where: { schoolId, teacherId: teacher.id, dayOfWeek: todayDay },
        orderBy: { period: "asc" },
        include: {
          subject: { select: { name: true } },
          classRoom: { include: { gradeLevel: { select: { name: true } } } },
        },
      }),
      prisma.timetableSlot.findMany({ where: { schoolId, teacherId: teacher.id }, select: { classRoomId: true }, distinct: ["classRoomId"] }),
      prisma.homework.count({ where: { schoolId, OR: [{ teacherId: teacher.id }, { createdByName: user.name }] } }),
      prisma.exam.count({ where: { schoolId, createdById: user.id } }),
    ]);
    const payload: DashboardPayload = {
      role: user.role,
      stats: [
        { label: "حصص اليوم", value: slots.length.toLocaleString("en-US"), hint: "حسب جدولك الأسبوعي", tone: "brand" },
        { label: "الفصول", value: allSlots.length.toLocaleString("en-US"), hint: "فصول مسندة إليك", tone: "sky" },
        { label: "الواجبات", value: homeworkCount.toLocaleString("en-US"), hint: "واجبات أضفتها", tone: "violet" },
        { label: "الاختبارات", value: examCount.toLocaleString("en-US"), hint: "اختبارات أنشأتها", tone: "amber" },
      ],
      itemsTitle: "جدول حصص اليوم",
      items: slots.map((s) => ({
        id: s.id,
        title: s.subject.name,
        subtitle: `${s.classRoom.gradeLevel.name} - ${s.classRoom.name}`,
        badge: `الحصة ${s.period} · ${s.startTime} - ${s.endTime}`,
      })),
    };
    return mobileJson(payload);
  }

  // ───────────── الطالب ─────────────
  if (user.role === "STUDENT") {
    const student = await prisma.student.findFirst({
      where: { schoolId, userId: user.id },
      include: { classRoom: true },
    });
    if (!student) {
      return mobileJson({ role: user.role, stats: [], itemsTitle: "واجبات قادمة", items: [] });
    }
    const [attendance, grades, homework, slots] = await Promise.all([
      prisma.attendance.findMany({ where: { schoolId, studentId: student.id }, select: { status: true } }),
      prisma.grade.findMany({
        where: { schoolId, studentId: student.id, exam: { published: true } },
        include: { exam: { select: { maxScore: true } } },
      }),
      prisma.homework.findMany({
        where: { schoolId, classRoomId: student.classRoomId ?? "__none__", dueDate: { gte: todayStart } },
        orderBy: { dueDate: "asc" },
        take: 6,
        include: { subject: { select: { name: true } } },
      }),
      student.classRoomId
        ? prisma.timetableSlot.findMany({
            where: { schoolId, classRoomId: student.classRoomId, dayOfWeek: todayDay },
            orderBy: { period: "asc" },
            include: { subject: { select: { name: true } } },
          })
        : Promise.resolve([]),
    ]);
    const attTotal = attendance.length;
    const attPresent = attendance.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
    const pcts = grades.map((g) => (g.score / (g.exam.maxScore || 100)) * 100);
    const avg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null;
    const payload: DashboardPayload = {
      role: user.role,
      stats: [
        { label: "نسبة الحضور", value: `${percent(attPresent, attTotal)}%`, hint: `${attTotal} يوماً مسجلاً`, tone: "brand" },
        { label: "المتوسط العام", value: avg !== null ? `${avg}%` : "—", hint: `${grades.length} اختبار منشور`, tone: "sky" },
        { label: "واجبات قادمة", value: homework.length.toLocaleString("en-US"), hint: "بانتظار التسليم", tone: "violet" },
        { label: "حصص اليوم", value: slots.length.toLocaleString("en-US"), hint: "حسب جدولك", tone: "amber" },
      ],
      itemsTitle: "واجبات قادمة",
      items: homework.map((h) => ({
        id: h.id,
        title: h.title,
        subtitle: h.subject.name,
        badge: "واجب",
        date: formatDate(h.dueDate),
      })),
    };
    return mobileJson(payload);
  }

  // ───────────── ولي الأمر ─────────────
  if (user.role === "PARENT") {
    const parent = await prisma.parent.findFirst({
      where: { schoolId, userId: user.id },
      include: {
        students: {
          include: { classRoom: { include: { gradeLevel: { select: { name: true } } } } },
        },
      },
    });
    const children = parent?.students ?? [];
    const ids = children.map((c) => c.id);
    const [attendance, invoices, unread] = await Promise.all([
      ids.length
        ? prisma.attendance.findMany({ where: { schoolId, studentId: { in: ids } }, select: { studentId: true, status: true } })
        : Promise.resolve([]),
      ids.length
        ? prisma.invoice.findMany({ where: { schoolId, studentId: { in: ids } }, select: { amount: true, paidAmount: true } })
        : Promise.resolve([]),
      prisma.notification.count({ where: { userId: user.id, read: false } }),
    ]);
    const present = attendance.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
    const totalFees = invoices.reduce((s, i) => s + i.amount, 0);
    const paidFees = invoices.reduce((s, i) => s + i.paidAmount, 0);
    const remaining = Math.max(totalFees - paidFees, 0);
    const payload: DashboardPayload = {
      role: user.role,
      stats: [
        { label: "الأبناء", value: children.length.toLocaleString("en-US"), hint: "طلاب مسجلون", tone: "brand" },
        { label: "متوسط الحضور", value: `${percent(present, attendance.length)}%`, hint: `${attendance.length} سجل حضور`, tone: "sky" },
        { label: "المستحقات المتبقية", value: formatMoney(remaining), hint: remaining > 0 ? "رسوم غير مسددة" : "جميع الرسوم مسددة", tone: "amber" },
        { label: "إشعارات غير مقروءة", value: unread.toLocaleString("en-US"), hint: "بانتظار الاطلاع", tone: "violet" },
      ],
      itemsTitle: "أبنائي",
      items: children.map((c) => ({
        id: c.id,
        title: c.name,
        subtitle: c.classRoom ? `${c.classRoom.gradeLevel.name} - ${c.classRoom.name}` : "غير مسند لصف",
        badge: STUDENT_STATUS[c.status]?.label ?? c.status,
      })),
    };
    return mobileJson(payload);
  }

  return mobileJson({ role: user.role, stats: [], itemsTitle: "", items: [] } satisfies DashboardPayload);
}
