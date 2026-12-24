import Link from "next/link";
import type { Metadata } from "next";
import {
  Users,
  ClipboardCheck,
  Award,
  Wallet,
  ArrowLeft,
  GraduationCap,
  CalendarDays,
  ReceiptText,
  TrendingUp,
  HeartHandshake,
  CheckCircle2,
  BookMarked,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar } from "@/components/charts/ProgressBar";
import { formatDate, formatMoney, classLabel, percent, gradeLetter } from "@/lib/utils";
import { STUDENT_STATUS, INVOICE_STATUS } from "@/lib/constants";

export const metadata: Metadata = { title: "أبنائي" };

export default async function ChildrenPage() {
  const user = await requireSchoolRole("PARENT");
  const schoolId = user.schoolId;

  const parent = await prisma.parent.findFirst({
    where: { userId: user.id, schoolId },
    include: {
      students: {
        orderBy: { name: "asc" },
        include: { classRoom: { include: { gradeLevel: true } } },
      },
    },
  });

  const children = parent?.students ?? [];
  const ids = children.map((c) => c.id);

  const [attendance, grades, invoices, homework] = await Promise.all([
    ids.length
      ? prisma.attendance.findMany({
          where: { schoolId, studentId: { in: ids } },
          orderBy: { date: "desc" },
          select: { studentId: true, date: true, status: true },
        })
      : Promise.resolve([]),
    ids.length
      ? prisma.grade.findMany({
          where: { schoolId, studentId: { in: ids }, exam: { published: true } },
          include: { exam: { include: { subject: true } } },
          orderBy: { exam: { date: "desc" } },
        })
      : Promise.resolve([]),
    ids.length
      ? prisma.invoice.findMany({
          where: { schoolId, studentId: { in: ids } },
          select: { studentId: true, amount: true, paidAmount: true, status: true, dueDate: true },
        })
      : Promise.resolve([]),
    ids.length
      ? prisma.homework.findMany({
          where: { schoolId, classRoomId: { in: children.map((c) => c.classRoomId).filter((x): x is string => Boolean(x)) } },
          select: { classRoomId: true, dueDate: true },
        })
      : Promise.resolve([]),
  ]);

  const childStats = children.map((child) => {
    const att = attendance.filter((a) => a.studentId === child.id);
    const present = att.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
    const rate = percent(present, att.length);
    const absent = att.filter((a) => a.status === "ABSENT").length;

    const gr = grades.filter((g) => g.studentId === child.id);
    const avgPct = gr.length
      ? Math.round(gr.reduce((s, g) => s + (g.score / (g.exam.maxScore || 100)) * 100, 0) / gr.length)
      : null;
    const letter = avgPct !== null ? gradeLetter(avgPct) : null;

    const inv = invoices.filter((i) => i.studentId === child.id);
    const total = inv.reduce((s, i) => s + i.amount, 0);
    const paid = inv.reduce((s, i) => s + i.paidAmount, 0);
    const remaining = Math.max(total - paid, 0);

    const now = new Date();
    const todayUTC = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    const hw = child.classRoomId
      ? homework.filter((h) => h.classRoomId === child.classRoomId && new Date(h.dueDate) >= todayUTC).length
      : 0;

    const latest = gr.slice(0, 3);
    return { child, attCount: att.length, rate, absent, grCount: gr.length, avgPct, letter, total, paid, remaining, hw, latest };
  });

  const totalOutstanding = childStats.reduce((s, c) => s + c.remaining, 0);
  const avgAttendance = childStats.length
    ? Math.round(childStats.reduce((s, c) => s + c.rate, 0) / childStats.filter((c) => c.attCount > 0).length || 0)
    : 0;
  const withRates = childStats.filter((c) => c.attCount > 0);
  const overallAttendance = withRates.length ? Math.round(withRates.reduce((s, c) => s + c.rate, 0) / withRates.length) : 0;
  const graded = childStats.filter((c) => c.avgPct !== null);
  const best = graded.length ? graded.reduce((a, b) => ((a.avgPct ?? 0) >= (b.avgPct ?? 0) ? a : b)) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="أبنائي"
        subtitle={`متابعة شاملة لحضور ونتائج ورسوم أبنائك · ${user.schoolName}`}
      />

      {children.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<Users className="h-7 w-7" />}
            title="لا يوجد أبناء مرتبطون بحسابك"
            description="يرجى التواصل مع إدارة المدرسة لربط حساب ولي الأمر بالأبناء المسجلين."
          />
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard title="عدد الأبناء" value={children.length.toLocaleString("en-US")} hint={`${children.filter((c) => c.status === "ACTIVE").length} طالب نشط`} icon={<Users className="h-5 w-5" />} tone="brand" />
            <StatCard title="متوسط الحضور" value={`${overallAttendance}%`} hint="متوسط نسبة حضور الأبناء" icon={<ClipboardCheck className="h-5 w-5" />} tone="sky" />
            <StatCard title="المستحقات المتبقية" value={formatMoney(totalOutstanding)} hint={totalOutstanding > 0 ? "رسوم دراسية غير مسددة" : "جميع الرسوم مسددة"} icon={<Wallet className="h-5 w-5" />} tone={totalOutstanding > 0 ? "amber" : "violet"} />
            <StatCard title="الأعلى تحصيلاً" value={best ? (best.letter?.label ?? "—") : "—"} hint={best ? `${best.child.name} · ${best.avgPct}%` : "بانتظار نشر النتائج"} icon={<Award className="h-5 w-5" />} tone="violet" />
          </div>

          <div className="grid gap-6">
            {childStats.map(({ child, attCount, rate, absent, grCount, avgPct, letter, remaining, total, paid, hw, latest }) => {
              const st = STUDENT_STATUS[child.status] ?? STUDENT_STATUS.ACTIVE;
              return (
                <div key={child.id} className="card overflow-hidden">
                  <div className="flex flex-col gap-4 border-b border-slate-100 bg-gradient-to-l from-slate-50/50 to-white p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3.5">
                      <Avatar name={child.name} size="lg" />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-lg font-black text-slate-900">{child.name}</h2>
                          <span className={`badge ${st.classes}`}>{st.label}</span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1.5">
                            <GraduationCap className="h-3.5 w-3.5 text-slate-400" />
                            {child.classRoom ? classLabel(child.classRoom) : "غير مسند لصف"}
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-slate-400" dir="ltr">
                            {child.studentNo}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                            مسجل منذ {formatDate(child.enrollDate)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link href={`/results?childId=${child.id}`} className="btn-primary btn-sm">
                        <Award className="h-3.5 w-3.5" />
                        النتائج
                      </Link>
                      <Link href={`/fees?childId=${child.id}`} className="btn-secondary btn-sm">
                        <ReceiptText className="h-3.5 w-3.5" />
                        الرسوم
                      </Link>
                    </div>
                  </div>

                  <div className="grid gap-5 p-5 lg:grid-cols-12">
                    <div className="lg:col-span-4">
                      <div className="rounded-2xl border border-slate-100 bg-slate-50/50 p-4">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                            <ClipboardCheck className="h-4 w-4 text-brand-600" />
                            الحضور والغياب
                          </span>
                          <span className={`badge ${rate >= 90 ? "bg-emerald-50 text-emerald-700" : rate >= 75 ? "bg-amber-50 text-amber-700" : "bg-rose-50 text-rose-700"}`}>
                            {attCount ? `${rate}%` : "لا سجلات"}
                          </span>
                        </div>
                        <ProgressBar value={rate} color={rate >= 90 ? "bg-emerald-500" : rate >= 75 ? "bg-amber-500" : "bg-rose-500"} className="mt-3" height="h-2.5" />
                        <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
                          <span>{attCount} يوماً مسجلاً</span>
                          <span className={absent > 0 ? "font-bold text-rose-600" : ""}>{absent} يوم غياب</span>
                        </div>
                        <Link href="/attendance" className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-brand-600 hover:underline">
                          سجل الحضور الكامل
                          <ArrowLeft className="h-3 w-3" />
                        </Link>
                      </div>

                      <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50/50 p-4">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                            <Wallet className="h-4 w-4 text-amber-600" />
                            الرسوم الدراسية
                          </span>
                          <span className={`badge ${remaining > 0 ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>
                            {remaining > 0 ? `${formatMoney(remaining)} متبقٍ` : "مسدد"}
                          </span>
                        </div>
                        <div className="mt-3 space-y-1.5 text-[11px] text-slate-500">
                          <div className="flex justify-between"><span>إجمالي الرسوم</span><span className="font-bold text-slate-700">{formatMoney(total)}</span></div>
                          <div className="flex justify-between"><span>المسدّد</span><span className="font-bold text-emerald-600">{formatMoney(paid)}</span></div>
                        </div>
                        <ProgressBar value={percent(paid, total)} color={remaining > 0 ? "bg-amber-500" : "bg-emerald-500"} className="mt-3" />
                      </div>
                    </div>

                    <div className="lg:col-span-4">
                      <div className="h-full rounded-2xl border border-slate-100 bg-slate-50/50 p-4">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                            <Award className="h-4 w-4 text-violet-600" />
                            المستوى الدراسي
                          </span>
                          {letter && <span className={`badge ${letter.bg} ${letter.color}`}>{letter.label}</span>}
                        </div>
                        {avgPct === null ? (
                          <p className="mt-5 rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center text-[11px] leading-relaxed text-slate-400">
                            لم تُنشر نتائج اختبارات بعد. ستظهر هنا النتائج والمتوسط العام فور نشرها.
                          </p>
                        ) : (
                          <>
                            <div className="mt-4 flex items-end gap-2">
                              <p className="text-3xl font-black text-slate-900">{avgPct}%</p>
                              <p className="pb-1 text-[11px] font-semibold text-slate-400">متوسط {grCount} اختبار منشور</p>
                            </div>
                            <ProgressBar value={avgPct} color={avgPct >= 90 ? "bg-emerald-500" : avgPct >= 75 ? "bg-brand-500" : avgPct >= 60 ? "bg-amber-500" : "bg-rose-500"} className="mt-3" height="h-2.5" />
                            <div className="mt-4 space-y-2">
                              {latest.map((g) => {
                                const p = Math.round((g.score / (g.exam.maxScore || 100)) * 100);
                                const l = gradeLetter(g.score, g.exam.maxScore);
                                return (
                                  <div key={g.id} className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 ring-1 ring-slate-100">
                                    <div className="min-w-0">
                                      <p className="truncate text-[11px] font-bold text-slate-700">{g.exam.subject.name}</p>
                                      <p className="text-[10px] text-slate-400">{g.exam.title}</p>
                                    </div>
                                    <div className="shrink-0 text-left">
                                      <p className="text-[11px] font-black text-slate-800" dir="ltr">{g.score} / {g.exam.maxScore}</p>
                                      <p className={`text-[10px] font-bold ${l.color}`}>{p}% · {l.label}</p>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="lg:col-span-4">
                      <div className="flex h-full flex-col gap-4">
                        <div className="rounded-2xl border border-slate-100 bg-slate-50/50 p-4">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                            <BookMarked className="h-4 w-4 text-amber-600" />
                            مهام قادمة
                          </span>
                          <div className="mt-3 grid grid-cols-2 gap-2.5">
                            <div className="rounded-xl bg-white px-3 py-3 text-center ring-1 ring-slate-100">
                              <p className="text-xl font-black text-slate-900">{hw}</p>
                              <p className="mt-0.5 text-[10px] font-bold text-slate-500">واجب قادم</p>
                            </div>
                            <div className="rounded-xl bg-white px-3 py-3 text-center ring-1 ring-slate-100">
                              <p className="text-xl font-black text-slate-900">{grCount}</p>
                              <p className="mt-0.5 text-[10px] font-bold text-slate-500">نتيجة منشورة</p>
                            </div>
                          </div>
                          <Link href="/homework" className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-brand-600 hover:underline">
                            متابعة الواجبات
                            <ArrowLeft className="h-3 w-3" />
                          </Link>
                        </div>

                        <div className="flex flex-1 items-start gap-3 rounded-2xl bg-brand-50/60 p-4 ring-1 ring-brand-100">
                          <HeartHandshake className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                          <p className="text-[11px] leading-relaxed text-brand-900/80">
                            {remaining > 0
                              ? `لدى ${child.name} مستحقات دراسية بقيمة ${formatMoney(remaining)}. يمكن السداد لدى المحاسب المدرسي وسيتحدث سجل الفواتير تلقائياً.`
                              : avgPct !== null && avgPct >= 90
                                ? `أداء متميز لـ ${child.name}! ننصح بالاستمرار على نفس المستوى والمتابعة الدورية للواجبات.`
                                : `تابعوا حضور ${child.name} وواجباته أولاً بأول، وتواصلوا مع المعلمين عند ملاحظة أي تراجع.`}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Link href="/results" className="card card-pad group flex items-center gap-3 transition hover:border-brand-200 hover:shadow-md">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600"><Award className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold text-slate-800 group-hover:text-brand-700">النتائج وكشوف الدرجات</p>
                <p className="mt-0.5 text-[11px] text-slate-400">عرض وطباعة بطاقات النتائج</p>
              </div>
              <ArrowLeft className="h-4 w-4 text-slate-300 transition group-hover:text-brand-600" />
            </Link>
            <Link href="/attendance" className="card card-pad group flex items-center gap-3 transition hover:border-brand-200 hover:shadow-md">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600"><ClipboardCheck className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold text-slate-800 group-hover:text-brand-700">سجل الحضور والغياب</p>
                <p className="mt-0.5 text-[11px] text-slate-400">متابعة الحضور اليومي والسجل الكامل</p>
              </div>
              <ArrowLeft className="h-4 w-4 text-slate-300 transition group-hover:text-brand-600" />
            </Link>
            <Link href="/fees" className="card card-pad group flex items-center gap-3 transition hover:border-brand-200 hover:shadow-md">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><Wallet className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold text-slate-800 group-hover:text-brand-700">الفواتير والمدفوعات</p>
                <p className="mt-0.5 text-[11px] text-slate-400">متابعة سداد الرسوم الدراسية</p>
              </div>
              <ArrowLeft className="h-4 w-4 text-slate-300 transition group-hover:text-brand-600" />
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
