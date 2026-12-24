import Link from "next/link";
import {
  Users,
  ClipboardCheck,
  Wallet,
  Award,
  Bell,
  ArrowLeft,
  CalendarDays,
  ReceiptText,
  GraduationCap,
  CheckCircle2,
  AlertCircle,
  BookOpen,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Avatar } from "@/components/ui/Avatar";
import { ProgressBar } from "@/components/charts/ProgressBar";
import { formatDate, formatMoney, percent, timeAgo, gradeLetter } from "@/lib/utils";
import { NOTIFICATION_TYPES, EXAM_TYPES } from "@/lib/constants";

export async function ParentDashboard({ user }: { user: SessionUser }) {
  const parent = await prisma.parent.findUnique({
    where: { userId: user.id },
    include: {
      students: {
        include: {
          classRoom: { include: { gradeLevel: true } },
          attendance: { select: { status: true } },
          grades: { select: { score: true, exam: { select: { maxScore: true } } } },
          invoices: { select: { amount: true, paidAmount: true, status: true } },
        },
      },
    },
  });

  if (!parent) {
    return (
      <div className="card">
        <EmptyState
          icon={<Users className="h-7 w-7" />}
          title="لم يتم ربط حسابك بملف ولي أمر"
          description="يرجى التواصل مع إدارة المدرسة لتحديث بياناتك وربطك بأبنائك."
        />
      </div>
    );
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const classIds = parent.students.map((s) => s.classRoomId).filter((id): id is string => Boolean(id));

  const [upcomingExams, notifications] = await Promise.all([
    classIds.length
      ? prisma.exam.findMany({
          where: { schoolId: parent.schoolId, classRoomId: { in: classIds }, date: { gte: today } },
          orderBy: { date: "asc" },
          take: 4,
          include: { subject: true, classRoom: { include: { gradeLevel: true } } },
        })
      : Promise.resolve([]),
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  const children = parent.students.map((child) => {
    const attended = child.attendance.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
    const attendanceRate = percent(attended, child.attendance.length);
    const average = child.grades.length
      ? Math.round(child.grades.reduce((sum, g) => sum + (g.score / (g.exam.maxScore || 100)) * 100, 0) / child.grades.length)
      : 0;
    const outstanding = child.invoices.reduce((sum, i) => sum + Math.max(i.amount - i.paidAmount, 0), 0);
    return { ...child, attendanceRate, average, outstanding, absences: child.attendance.filter((a) => a.status === "ABSENT").length };
  });

  const totalOutstanding = children.reduce((sum, c) => sum + c.outstanding, 0);
  const avgAttendance = children.length ? Math.round(children.reduce((sum, c) => sum + c.attendanceRate, 0) / children.length) : 0;
  const avgPerformance = children.length ? Math.round(children.reduce((sum, c) => sum + c.average, 0) / children.length) : 0;

  const dues = children.flatMap((child) =>
    child.invoices
      .filter((i) => i.status !== "PAID")
      .map((i) => ({ student: child.name, studentId: child.id, remaining: i.amount - i.paidAmount, status: i.status }))
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="لوحة ولي الأمر"
        subtitle={`متابعة أبنائك في ${user.schoolName} · ${children.length} أبناء`}
        actions={
          <>
            <Link href="/notifications" className="btn-secondary">
              <Bell className="h-4 w-4" />
              الإشعارات
            </Link>
            <Link href="/fees" className="btn-primary">
              <Wallet className="h-4 w-4" />
              الرسوم والفواتير
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="أبنائي"
          value={children.length.toLocaleString("en-US")}
          hint="طلاب مسجلون في المدرسة"
          icon={<Users className="h-5 w-5" />}
          tone="brand"
        />
        <StatCard
          title="متوسط الحضور"
          value={`${avgAttendance}%`}
          hint={children.reduce((s, c) => s + c.absences, 0) + " يوم غياب إجمالي"}
          icon={<ClipboardCheck className="h-5 w-5" />}
          tone="sky"
        />
        <StatCard
          title="المعدل الدراسي"
          value={`${avgPerformance}%`}
          hint="متوسط أداء الأبناء"
          icon={<Award className="h-5 w-5" />}
          tone="violet"
        />
        <StatCard
          title="رسوم مستحقة"
          value={formatMoney(totalOutstanding)}
          hint={totalOutstanding > 0 ? "يرجى السداد قبل موعد الاستحقاق" : "جميع الرسوم مسددة"}
          icon={<Wallet className="h-5 w-5" />}
          tone={totalOutstanding > 0 ? "amber" : "brand"}
        />
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="section-title">أبنائي</h2>
          <Link href="/children" className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:underline">
            كل التفاصيل
            <ArrowLeft className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {children.map((child) => {
            const averageLetter = gradeLetter(child.average);
            return (
              <div key={child.id} className="card card-pad">
                <div className="flex items-center gap-3">
                  <Avatar name={child.name} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold text-slate-800">{child.name}</p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-400">
                      {child.classRoom ? `${child.classRoom.gradeLevel.name} - ${child.classRoom.name}` : "غير مسند"}
                    </p>
                  </div>
                  <span className={`badge ${averageLetter.bg} ${averageLetter.color}`}>{averageLetter.label}</span>
                </div>

                <div className="mt-4 space-y-3">
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-500">الحضور</span>
                      <span className="font-extrabold text-slate-700">{child.attendanceRate}%</span>
                    </div>
                    <ProgressBar value={child.attendanceRate} color={child.attendanceRate >= 90 ? "bg-brand-500" : "bg-amber-500"} height="h-1.5" />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-500">المعدل الدراسي</span>
                      <span className="font-extrabold text-slate-700">{child.average}%</span>
                    </div>
                    <ProgressBar value={child.average} color="bg-sky-500" height="h-1.5" />
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-[11px]">
                  <span className="font-semibold text-slate-500">المستحق</span>
                  <span className={`font-extrabold ${child.outstanding > 0 ? "text-rose-600" : "text-emerald-600"}`}>
                    {child.outstanding > 0 ? formatMoney(child.outstanding) : "لا يوجد"}
                  </span>
                </div>

                <Link href="/children" className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2 text-[11px] font-bold text-slate-600 transition hover:border-brand-300 hover:bg-brand-50/40 hover:text-brand-700">
                  متابعة الابن
                  <ArrowLeft className="h-3 w-3" />
                </Link>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card card-pad">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="section-title">اختبارات قادمة</h2>
              <p className="muted mt-0.5">لأبنائك في الأيام القادمة</p>
            </div>
            <BookOpen className="h-4 w-4 text-slate-300" />
          </div>
          <div className="mt-4 space-y-3">
            {upcomingExams.length === 0 && <p className="muted">لا توجد اختبارات قادمة.</p>}
            {upcomingExams.map((e) => (
              <div key={e.id} className="flex items-center gap-3 rounded-xl border border-slate-100 p-2.5">
                <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg bg-violet-50 text-violet-700">
                  <span className="text-sm font-extrabold leading-none">{new Date(e.date).getDate()}</span>
                  <span className="text-[9px] font-semibold">{new Date(e.date).getMonth() + 1}/{new Date(e.date).getFullYear() % 100}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-slate-700">{e.title}</p>
                  <p className="mt-0.5 truncate text-[10px] text-slate-400">
                    {EXAM_TYPES[e.type] ?? e.type} · {e.classRoom.gradeLevel.name} - {e.classRoom.name}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card card-pad">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="section-title">الإشعارات الأخيرة</h2>
              <p className="muted mt-0.5">رسائل المدرسة وتنبيهات الأبناء</p>
            </div>
            <Link href="/notifications" className="text-[11px] font-bold text-brand-600 hover:underline">الكل</Link>
          </div>
          <div className="mt-4 space-y-3.5">
            {notifications.length === 0 && <p className="muted">لا توجد إشعارات.</p>}
            {notifications.map((n) => {
              const type = NOTIFICATION_TYPES[n.type] ?? NOTIFICATION_TYPES.INFO;
              return (
                <div key={n.id} className="flex items-start gap-2.5">
                  <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${type.color}`}>
                    <Bell className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-bold text-slate-700">{n.title}</p>
                      {!n.read && <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-400">{n.body}</p>
                    <p className="mt-1 text-[10px] text-slate-300">{timeAgo(n.createdAt)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card card-pad">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="section-title">مستحقات مالية</h2>
              <p className="muted mt-0.5">الفواتير غير المسددة</p>
            </div>
            <ReceiptText className="h-4 w-4 text-slate-300" />
          </div>
          <div className="mt-4 space-y-3">
            {dues.length === 0 && (
              <div className="rounded-xl bg-emerald-50 px-4 py-5 text-center">
                <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-500" />
                <p className="mt-2 text-xs font-bold text-emerald-700">لا توجد مستحقات — جميع الفواتير مسددة</p>
              </div>
            )}
            {dues.slice(0, 5).map((d, i) => (
              <div key={i} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                  <AlertCircle className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-slate-700">{d.student}</p>
                  <p className="text-[10px] text-slate-400">{d.status === "PARTIAL" ? "مدفوعة جزئياً" : "غير مدفوعة"}</p>
                </div>
                <span className="text-xs font-extrabold text-rose-600">{formatMoney(d.remaining)}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Link href="/attendance" className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50">
              <ClipboardCheck className="h-3.5 w-3.5 text-brand-600" />
              الحضور والغياب
            </Link>
            <Link href="/results" className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50">
              <Award className="h-3.5 w-3.5 text-brand-600" />
              النتائج
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
