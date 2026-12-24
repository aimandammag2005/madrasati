import Link from "next/link";
import {
  Users,
  GraduationCap,
  Layers,
  Wallet,
  ArrowLeft,
  ClipboardCheck,
  Plus,
  BookOpen,
  FileBarChart,
  CalendarDays,
  Megaphone,
  AlertTriangle,
  ReceiptText,
  TrendingUp,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { BarChart } from "@/components/charts/BarChart";
import { Donut } from "@/components/charts/Donut";
import { ProgressBar } from "@/components/charts/ProgressBar";
import { Avatar } from "@/components/ui/Avatar";
import { formatDate, formatMoney, percent, timeAgo } from "@/lib/utils";
import { DAYS } from "@/lib/constants";

const WEEKDAY_SHORT = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];

export async function SchoolDashboard({ user }: { user: SessionUser }) {
  const schoolId = user.schoolId!;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monthAgo = new Date(today);
  monthAgo.setDate(monthAgo.getDate() - 30);

  const [
    studentsCount,
    teachersCount,
    classesCount,
    subjectsCount,
    invoiceAgg,
    overdueCount,
    recentStudents,
    attendance,
    grades,
    upcomingExams,
    upcomingHomework,
    announcements,
  ] = await Promise.all([
    prisma.student.count({ where: { schoolId, status: "ACTIVE" } }),
    prisma.teacher.count({ where: { schoolId } }),
    prisma.classRoom.count({ where: { schoolId } }),
    prisma.subject.count({ where: { schoolId } }),
    prisma.invoice.aggregate({ where: { schoolId }, _sum: { amount: true, paidAmount: true } }),
    prisma.invoice.count({ where: { schoolId, status: { not: "PAID" }, dueDate: { lt: today } } }),
    prisma.student.findMany({
      where: { schoolId },
      orderBy: { enrollDate: "desc" },
      take: 6,
      include: {
        classRoom: { include: { gradeLevel: true } },
        parent: { select: { name: true } },
      },
    }),
    prisma.attendance.findMany({
      where: { schoolId, date: { gte: monthAgo } },
      select: { date: true, status: true },
    }),
    prisma.grade.findMany({
      where: { schoolId, exam: { published: true } },
      select: { score: true, exam: { select: { maxScore: true } } },
    }),
    prisma.exam.findMany({
      where: { schoolId, date: { gte: today } },
      orderBy: { date: "asc" },
      take: 4,
      include: { subject: true, classRoom: { include: { gradeLevel: true } } },
    }),
    prisma.homework.findMany({
      where: { schoolId, dueDate: { gte: today } },
      orderBy: { dueDate: "asc" },
      take: 4,
      include: { subject: true, classRoom: { include: { gradeLevel: true } } },
    }),
    prisma.announcement.findMany({
      where: { schoolId },
      orderBy: { createdAt: "desc" },
      take: 2,
    }),
  ]);

  const totalAmount = invoiceAgg._sum.amount ?? 0;
  const paidAmount = invoiceAgg._sum.paidAmount ?? 0;
  const collectionRate = percent(paidAmount, totalAmount);
  const outstanding = totalAmount - paidAmount;

  const attendanceByDate = new Map<string, { present: number; total: number }>();
  for (const a of attendance) {
    const key = a.date.toISOString().slice(0, 10);
    const current = attendanceByDate.get(key) ?? { present: 0, total: 0 };
    current.total += 1;
    if (a.status === "PRESENT" || a.status === "LATE") current.present += 1;
    attendanceByDate.set(key, current);
  }
  const attendanceDays = Array.from(attendanceByDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-7)
    .map(([date, v]) => ({
      label: WEEKDAY_SHORT[new Date(date).getDay()],
      value: percent(v.present, v.total),
    }));
  const attendanceTotal = attendance.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
  const attendanceRate = percent(attendanceTotal, attendance.length);

  const buckets = [
    { label: "ممتاز (90+)", value: 0, color: "#10b981" },
    { label: "جيد جداً (80+)", value: 0, color: "#34d399" },
    { label: "جيد (70+)", value: 0, color: "#38bdf8" },
    { label: "مقبول (60+)", value: 0, color: "#fbbf24" },
    { label: "يحتاج دعماً", value: 0, color: "#fb7185" },
  ];
  let totalPct = 0;
  for (const g of grades) {
    const pct = (g.score / (g.exam.maxScore || 100)) * 100;
    totalPct += pct;
    if (pct >= 90) buckets[0].value++;
    else if (pct >= 80) buckets[1].value++;
    else if (pct >= 70) buckets[2].value++;
    else if (pct >= 60) buckets[3].value++;
    else buckets[4].value++;
  }
  const average = grades.length ? Math.round(totalPct / grades.length) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="لوحة تحكم المدرسة"
        subtitle={`${user.schoolName} · الفصل الدراسي الثاني 1448هـ`}
        actions={
          <>
            <Link href="/attendance" className="btn-secondary">
              <ClipboardCheck className="h-4 w-4" />
              تسجيل الحضور
            </Link>
            <Link href="/students/new" className="btn-primary">
              <Plus className="h-4 w-4" />
              إضافة طالب
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="إجمالي الطلاب"
          value={studentsCount.toLocaleString("en-US")}
          hint={`${classesCount} فصلاً دراسياً`}
          icon={<Users className="h-5 w-5" />}
          tone="brand"
          trend={{ value: "طلاب نشطون" }}
        />
        <StatCard
          title="المعلمون"
          value={teachersCount.toLocaleString("en-US")}
          hint={`${subjectsCount} مواد دراسية`}
          icon={<GraduationCap className="h-5 w-5" />}
          tone="sky"
        />
        <StatCard
          title="الفصول الدراسية"
          value={classesCount.toLocaleString("en-US")}
          hint={`${subjectsCount} مادة · 6 مراحل`}
          icon={<Layers className="h-5 w-5" />}
          tone="violet"
        />
        <StatCard
          title="إجمالي التحصيل"
          value={formatMoney(paidAmount)}
          hint={`من أصل ${formatMoney(totalAmount)}`}
          icon={<Wallet className="h-5 w-5" />}
          tone="amber"
          trend={{ value: `${collectionRate}% نسبة التحصيل` }}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card card-pad xl:col-span-2">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="section-title">الحضور خلال آخر 30 يوماً</h2>
              <p className="muted mt-0.5">نسبة الحضور اليومية (حاضر + متأخر)</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="badge bg-emerald-50 text-emerald-700">
                <TrendingUp className="h-3 w-3" />
                {attendanceRate}% متوسط الحضور
              </span>
              <Link href="/reports?type=attendance" className="text-[11px] font-bold text-brand-600 hover:underline">
                التقرير
              </Link>
            </div>
          </div>
          <BarChart data={attendanceDays} height={210} valueSuffix="%" color="bg-brand-500" />
          <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5 text-xs">
            <span className="font-semibold text-slate-500">إجمالي سجلات الحضور</span>
            <span className="font-extrabold text-slate-700">{attendance.length.toLocaleString("en-US")} سجل</span>
          </div>
        </div>

        <div className="card card-pad">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="section-title">الأداء الدراسي</h2>
              <p className="muted mt-0.5">توزيع درجات الطلاب</p>
            </div>
            <Link href="/reports?type=performance" className="text-[11px] font-bold text-brand-600 hover:underline">
              التفاصيل
            </Link>
          </div>
          <Donut
            className="mt-6"
            segments={buckets}
            centerValue={`${average}%`}
            centerLabel="متوسط الأداء"
            size={150}
          />
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card overflow-hidden xl:col-span-2">
          <div className="flex items-center justify-between px-5 pt-5">
            <div>
              <h2 className="section-title">أحدث الطلاب المسجلين</h2>
              <p className="muted mt-0.5">آخر 6 عمليات تسجيل</p>
            </div>
            <Link href="/students" className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:underline">
              كل الطلاب
              <ArrowLeft className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="table-scroll mt-4">
            <table className="data-table">
              <thead>
                <tr>
                  <th>الطالب</th>
                  <th>الصف</th>
                  <th>ولي الأمر</th>
                  <th>الحالة</th>
                  <th>تاريخ التسجيل</th>
                </tr>
              </thead>
              <tbody>
                {recentStudents.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Link href={`/students/${s.id}`} className="flex items-center gap-2.5">
                        <Avatar name={s.name} size="xs" />
                        <div>
                          <p className="text-xs font-bold text-slate-700 hover:text-brand-600">{s.name}</p>
                          <p className="text-[10px] text-slate-400">{s.studentNo}</p>
                        </div>
                      </Link>
                    </td>
                    <td className="text-xs text-slate-500">
                      {s.classRoom ? `${s.classRoom.gradeLevel.name} - ${s.classRoom.name}` : "غير مسند"}
                    </td>
                    <td className="text-xs text-slate-500">{s.parent?.name ?? s.guardianName ?? "—"}</td>
                    <td>
                      <span className="badge bg-emerald-50 text-emerald-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        {s.status === "ACTIVE" ? "نشط" : "غير نشط"}
                      </span>
                    </td>
                    <td className="text-xs text-slate-500">{formatDate(s.enrollDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-5">
          <div className="card card-pad">
            <h2 className="section-title">إجراءات سريعة</h2>
            <div className="mt-4 grid grid-cols-3 gap-2.5">
              {[
                { href: "/attendance", icon: ClipboardCheck, label: "الحضور" },
                { href: "/exams/new", icon: BookOpen, label: "اختبار" },
                { href: "/homework/new", icon: FileBarChart, label: "واجب" },
                { href: "/fees", icon: ReceiptText, label: "الفواتير" },
                { href: "/timetable", icon: CalendarDays, label: "الجدول" },
                { href: "/announcements", icon: Megaphone, label: "إعلان" },
              ].map((a) => {
                const Icon = a.icon;
                return (
                  <Link key={a.href} href={a.href} className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-1 py-3 text-center transition hover:border-brand-300 hover:bg-brand-50/40">
                    <Icon className="h-4 w-4 text-brand-600" />
                    <span className="text-[10px] font-bold text-slate-600">{a.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="card card-pad">
            <div className="flex items-center justify-between">
              <h2 className="section-title">اختبارات قادمة</h2>
              <Link href="/exams" className="text-[11px] font-bold text-brand-600 hover:underline">الكل</Link>
            </div>
            <div className="mt-4 space-y-3">
              {upcomingExams.length === 0 && <p className="muted">لا توجد اختبارات قادمة.</p>}
              {upcomingExams.map((e) => (
                <Link key={e.id} href={`/exams/${e.id}`} className="flex items-center gap-3 rounded-xl border border-slate-100 p-2.5 transition hover:border-brand-200 hover:bg-brand-50/30">
                  <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg bg-sky-50 text-sky-700">
                    <span className="text-sm font-extrabold leading-none">{new Date(e.date).getDate()}</span>
                    <span className="text-[9px] font-semibold">{new Date(e.date).getMonth() + 1}/{new Date(e.date).getFullYear() % 100}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-slate-700">{e.title}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {e.classRoom.gradeLevel.name} - {e.classRoom.name} · {e.subject.name}
                    </p>
                  </div>
                  <span className={`badge ${e.published ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                    {e.published ? "منشور" : "قادم"}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card card-pad xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="section-title">التحصيل المالي</h2>
              <p className="muted mt-0.5">نسبة سداد الفواتير المسجلة</p>
            </div>
            <Link href="/fees" className="btn-secondary btn-sm">
              إدارة الفواتير
              <ArrowLeft className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-5 grid gap-5 sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-[11px] font-bold text-slate-400">إجمالي الفواتير</p>
              <p className="mt-1 text-lg font-extrabold text-slate-800">{formatMoney(totalAmount)}</p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-4">
              <p className="text-[11px] font-bold text-emerald-600">المحصّل</p>
              <p className="mt-1 text-lg font-extrabold text-emerald-700">{formatMoney(paidAmount)}</p>
            </div>
            <div className="rounded-xl bg-rose-50 p-4">
              <p className="text-[11px] font-bold text-rose-600">المتبقي</p>
              <p className="mt-1 text-lg font-extrabold text-rose-700">{formatMoney(outstanding)}</p>
            </div>
          </div>
          <div className="mt-5">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-500">نسبة التحصيل</span>
              <span className="font-extrabold text-brand-600">{collectionRate}%</span>
            </div>
            <ProgressBar value={collectionRate} />
          </div>
          {overdueCount > 0 && (
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-700">
              <AlertTriangle className="h-4 w-4" />
              يوجد {overdueCount} فاتورة متأخرة عن موعد السداد — يُنصح بإرسال تذكير لأولياء الأمور.
            </div>
          )}
        </div>

        <div className="card card-pad">
          <div className="flex items-center justify-between">
            <h2 className="section-title">آخر الإعلانات</h2>
            <Link href="/announcements" className="text-[11px] font-bold text-brand-600 hover:underline">الكل</Link>
          </div>
          <div className="mt-4 space-y-3">
            {announcements.length === 0 && <p className="muted">لا توجد إعلانات.</p>}
            {announcements.map((a) => (
              <div key={a.id} className="rounded-xl border border-slate-100 p-3">
                <p className="text-xs font-bold text-slate-700">{a.title}</p>
                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-400">{a.body}</p>
                <p className="mt-2 text-[10px] text-slate-300">{timeAgo(a.createdAt)}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-xl bg-slate-50 p-3">
            <p className="text-[11px] font-bold text-slate-500">اليوم</p>
            <p className="mt-1 text-xs font-semibold text-slate-700">{DAYS[now.getDay()]}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
