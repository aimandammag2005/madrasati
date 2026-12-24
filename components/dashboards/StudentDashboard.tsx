import Link from "next/link";
import {
  CalendarDays,
  ClipboardCheck,
  BookMarked,
  Wallet,
  Award,
  Bell,
  Clock,
  ArrowLeft,
  GraduationCap,
  CheckCircle2,
  UserCircle,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar } from "@/components/charts/ProgressBar";
import { Avatar } from "@/components/ui/Avatar";
import { formatDate, formatMoney, gradeLetter, percent, timeAgo } from "@/lib/utils";
import { DAYS, NOTIFICATION_TYPES } from "@/lib/constants";

export async function StudentDashboard({ user }: { user: SessionUser }) {
  const student = await prisma.student.findUnique({
    where: { userId: user.id },
    include: {
      classRoom: { include: { gradeLevel: true } },
      parent: { include: { user: { select: { email: true, phone: true } } } },
    },
  });

  if (!student) {
    return (
      <div className="card">
        <EmptyState
          icon={<GraduationCap className="h-7 w-7" />}
          title="لم يتم ربط حسابك بملف طالب"
          description="يرجى التواصل مع إدارة المدرسة لربط حسابك بسجلك الطلابي."
        />
      </div>
    );
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayDay = now.getDay();

  const [attendance, grades, homework, invoices, todaySchedule, notifications] = await Promise.all([
    prisma.attendance.findMany({ where: { studentId: student.id }, select: { status: true } }),
    prisma.grade.findMany({
      where: { studentId: student.id },
      orderBy: { exam: { date: "desc" } },
      include: { exam: { include: { subject: true } } },
    }),
    student.classRoomId
      ? prisma.homework.findMany({
          where: { classRoomId: student.classRoomId, dueDate: { gte: today } },
          orderBy: { dueDate: "asc" },
          take: 5,
          include: { subject: true },
        })
      : Promise.resolve([]),
    prisma.invoice.findMany({ where: { studentId: student.id }, orderBy: { dueDate: "asc" } }),
    student.classRoomId
      ? prisma.timetableSlot.findMany({
          where: { classRoomId: student.classRoomId, dayOfWeek: todayDay },
          orderBy: { period: "asc" },
          include: { subject: true, teacher: { include: { user: { select: { name: true } } } } },
        })
      : Promise.resolve([]),
    prisma.notification.findMany({
      where: { userId: user.id, read: false },
      orderBy: { createdAt: "desc" },
      take: 4,
    }),
  ]);

  const present = attendance.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
  const attendanceRate = percent(present, attendance.length);
  const absentDays = attendance.filter((a) => a.status === "ABSENT").length;
  const average = grades.length
    ? Math.round(grades.reduce((sum, g) => sum + (g.score / (g.exam.maxScore || 100)) * 100, 0) / grades.length)
    : 0;
  const outstanding = invoices.reduce((sum, i) => sum + Math.max(i.amount - i.paidAmount, 0), 0);
  const totalFees = invoices.reduce((sum, i) => sum + i.amount, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="بوابتي"
        subtitle={`أهلاً ${student.name.split(" ")[0]} · ${student.classRoom ? `${student.classRoom.gradeLevel.name} - ${student.classRoom.name}` : "غير مسند لصف"} · ${DAYS[todayDay]}`}
        actions={
          <>
            <Link href="/timetable" className="btn-secondary">
              <CalendarDays className="h-4 w-4" />
              جدولي
            </Link>
            <Link href="/results" className="btn-primary">
              <Award className="h-4 w-4" />
              نتائجي
            </Link>
          </>
        }
      />

      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-l from-navy-900 via-navy-800 to-brand-900 p-5 text-white shadow-card sm:p-6">
        <div className="pointer-events-none absolute -left-10 -top-16 h-48 w-48 rounded-full bg-brand-400/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-4">
          <Avatar name={student.name} size="lg" className="ring-4 ring-white/15" />
          <div className="min-w-0 flex-1">
            <p className="text-lg font-black">{student.name}</p>
            <p className="mt-0.5 text-xs text-slate-300">
              {student.classRoom ? `${student.classRoom.gradeLevel.name} - شعبة ${student.classRoom.name}` : "غير مسند"} · رقم الطالب {student.studentNo}
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 ring-1 ring-white/10">
            <Award className="h-4 w-4 text-amber-300" />
            <div>
              <p className="text-[10px] text-slate-300">المعدل العام</p>
              <p className="text-sm font-extrabold">{average}%</p>
            </div>
          </div>
          <Link href="/profile" className="rounded-xl bg-white/10 p-2.5 text-slate-200 transition hover:bg-white/20" title="الملف الشخصي">
            <UserCircle className="h-4.5 w-4.5" />
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="نسبة الحضور"
          value={`${attendanceRate}%`}
          hint={`${absentDays} يوم غياب من ${attendance.length} يوماً`}
          icon={<ClipboardCheck className="h-5 w-5" />}
          tone="brand"
        />
        <StatCard
          title="المعدل العام"
          value={`${average}%`}
          hint={`${grades.length} اختبار منشور`}
          icon={<Award className="h-5 w-5" />}
          tone="sky"
        />
        <StatCard
          title="واجبات قادمة"
          value={homework.length.toLocaleString("en-US")}
          hint={homework[0] ? `أقربها: ${homework[0].title}` : "لا توجد واجبات قادمة"}
          icon={<BookMarked className="h-5 w-5" />}
          tone="violet"
        />
        <StatCard
          title="رسوم مستحقة"
          value={formatMoney(outstanding)}
          hint={`من إجمالي ${formatMoney(totalFees)}`}
          icon={<Wallet className="h-5 w-5" />}
          tone={outstanding > 0 ? "amber" : "brand"}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card card-pad xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="section-title">جدول اليوم — {DAYS[todayDay]}</h2>
              <p className="muted mt-0.5">{formatDate(now)} · {todaySchedule.length} حصص</p>
            </div>
            <Link href="/timetable" className="text-[11px] font-bold text-brand-600 hover:underline">الجدول الأسبوعي</Link>
          </div>
          {todaySchedule.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-5 py-10 text-center">
              <CalendarDays className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-3 text-sm font-bold text-slate-600">لا توجد حصص مجدولة اليوم</p>
              <p className="mt-1 text-xs text-slate-400">راجع واجباتك أو استعد لحصص الغد.</p>
            </div>
          ) : (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {todaySchedule.map((slot, i) => (
                <div key={slot.id} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3.5">
                  <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-white text-brand-700 shadow-sm ring-1 ring-slate-100">
                    <Clock className="h-3.5 w-3.5 text-slate-300" />
                    <span className="mt-0.5 text-[10px] font-extrabold" dir="ltr">{slot.startTime}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold text-slate-800">{slot.subject.name}</p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-400">
                      {slot.teacher?.user.name ?? "المعلم"} · الحصة {slot.period} · {i === 0 ? "الحصة القادمة" : slot.endTime}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-5">
          <div className="card card-pad">
            <div className="flex items-center justify-between">
              <h2 className="section-title">إشعاراتي</h2>
              <Link href="/notifications" className="text-[11px] font-bold text-brand-600 hover:underline">الكل</Link>
            </div>
            <div className="mt-4 space-y-3">
              {notifications.length === 0 && <p className="muted">لا توجد إشعارات جديدة.</p>}
              {notifications.map((n) => {
                const type = NOTIFICATION_TYPES[n.type] ?? NOTIFICATION_TYPES.INFO;
                return (
                  <div key={n.id} className="flex items-start gap-2.5">
                    <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${type.color}`}>
                      <Bell className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-700">{n.title}</p>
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
              <h2 className="section-title">رسومي</h2>
              <Link href="/fees" className="text-[11px] font-bold text-brand-600 hover:underline">التفاصيل</Link>
            </div>
            <div className="mt-4">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-slate-400">المتبقي عليك</p>
                  <p className="mt-0.5 text-xl font-black text-slate-900">{formatMoney(outstanding)}</p>
                </div>
                <span className={`badge ${outstanding > 0 ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>
                  {outstanding > 0 ? "مطلوب السداد" : "مسدد بالكامل"}
                </span>
              </div>
              <div className="mt-4">
                <ProgressBar value={percent(totalFees - outstanding, totalFees)} />
                <p className="mt-1.5 text-[10px] text-slate-400">
                  سُدّد {formatMoney(totalFees - outstanding)} من {formatMoney(totalFees)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card overflow-hidden xl:col-span-2">
          <div className="flex items-center justify-between px-5 pt-5">
            <div>
              <h2 className="section-title">أحدث الدرجات</h2>
              <p className="muted mt-0.5">نتائج الاختبارات المنشورة</p>
            </div>
            <Link href="/results" className="text-[11px] font-bold text-brand-600 hover:underline">كل النتائج</Link>
          </div>
          <div className="table-scroll mt-4">
            <table className="data-table">
              <thead>
                <tr>
                  <th>الاختبار</th>
                  <th>المادة</th>
                  <th>التاريخ</th>
                  <th>الدرجة</th>
                  <th>التقدير</th>
                </tr>
              </thead>
              <tbody>
                {grades.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-slate-400">لا توجد درجات منشورة بعد.</td>
                  </tr>
                )}
                {grades.slice(0, 5).map((g) => {
                  const pct = Math.round((g.score / (g.exam.maxScore || 100)) * 100);
                  const letter = gradeLetter(g.score, g.exam.maxScore);
                  return (
                    <tr key={g.id}>
                      <td className="text-xs font-bold text-slate-700">{g.exam.title}</td>
                      <td className="text-xs text-slate-500">{g.exam.subject.name}</td>
                      <td className="text-xs text-slate-500">{formatDate(g.exam.date)}</td>
                      <td className="text-xs font-extrabold text-slate-800" dir="ltr">
                        {g.score} / {g.exam.maxScore}
                      </td>
                      <td>
                        <span className={`badge ${letter.bg} ${letter.color}`}>
                          <CheckCircle2 className="h-3 w-3" />
                          {letter.label} · {pct}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card card-pad">
          <div className="flex items-center justify-between">
            <h2 className="section-title">واجبات قادمة</h2>
            <Link href="/homework" className="text-[11px] font-bold text-brand-600 hover:underline">الكل</Link>
          </div>
          <div className="mt-4 space-y-3">
            {homework.length === 0 && <p className="muted">لا توجد واجبات قادمة حالياً.</p>}
            {homework.map((h) => (
              <div key={h.id} className="rounded-xl border border-slate-100 p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-bold text-slate-700">{h.title}</p>
                  <span className="badge bg-violet-50 text-violet-700">{h.subject.name}</span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-slate-400">{h.description}</p>
                <div className="mt-2.5 flex items-center justify-between text-[10px] font-semibold text-slate-400">
                  <span>موعد التسليم: {formatDate(h.dueDate)}</span>
                  <Link href="/homework" className="inline-flex items-center gap-0.5 font-bold text-brand-600">
                    التفاصيل
                    <ArrowLeft className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
