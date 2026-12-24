import Link from "next/link";
import type { Metadata } from "next";
import {
  Award,
  BookOpen,
  CheckCircle2,
  TrendingUp,
  Percent,
  Users,
  GraduationCap,
  Printer,
  CalendarDays,
  FileText,
  Info,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { Alert } from "@/components/ui/Alert";
import { BarChart } from "@/components/charts/BarChart";
import { PrintButton } from "@/components/print/PrintButton";
import { PrintHeader } from "@/components/print/PrintHeader";
import { formatDate, classLabel, percent, gradeLetter } from "@/lib/utils";
import { EXAM_TYPES } from "@/lib/constants";

export const metadata: Metadata = { title: "النتائج" };

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: { childId?: string };
}) {
  const user = await requireSchoolRole("STUDENT", "PARENT");
  const schoolId = user.schoolId;

  type ChildView = {
    id: string;
    name: string;
    studentNo: string;
    classRoom: { name: string; gradeLevel: { name: string } } | null;
  };

  let targets: ChildView[] = [];

  if (user.role === "STUDENT") {
    const student = await prisma.student.findFirst({
      where: { schoolId, userId: user.id },
      include: { classRoom: { include: { gradeLevel: true } } },
    });
    if (student) {
      targets = [{ id: student.id, name: student.name, studentNo: student.studentNo, classRoom: student.classRoom }];
    }
  } else {
    const parent = await prisma.parent.findFirst({
      where: { schoolId, userId: user.id },
      include: {
        students: {
          orderBy: { name: "asc" },
          include: { classRoom: { include: { gradeLevel: true } } },
        },
      },
    });
    targets = (parent?.students ?? []).map((s) => ({
      id: s.id,
      name: s.name,
      studentNo: s.studentNo,
      classRoom: s.classRoom,
    }));
  }

  if (targets.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title={user.role === "PARENT" ? "نتائج الأبناء" : "نتائجي"} subtitle="كشوف الدرجات والنتائج المنشورة" />
        <div className="card">
          <EmptyState
            icon={<Award className="h-7 w-7" />}
            title={user.role === "PARENT" ? "لا يوجد أبناء مرتبطون بحسابك" : "لم يتم ربط حسابك بملف طالب"}
            description="يرجى التواصل مع إدارة المدرسة لتحديث بياناتك."
          />
        </div>
      </div>
    );
  }

  const selected = targets.find((t) => t.id === searchParams.childId) ?? targets[0];

  const grades = await prisma.grade.findMany({
    where: {
      schoolId,
      studentId: selected.id,
      exam: { published: true, schoolId },
    },
    include: { exam: { include: { subject: { select: { name: true } } } } },
    orderBy: { exam: { date: "desc" } },
  });

  const rows = grades.map((g) => {
    const pct = Math.round((g.score / (g.exam.maxScore || 100)) * 100);
    return { g, pct, letter: gradeLetter(g.score, g.exam.maxScore) };
  });

  const count = rows.length;
  const avgPct = count ? Math.round(rows.reduce((s, r) => s + r.pct, 0) / count) : 0;
  const avgLetter = gradeLetter(avgPct);
  const highest = count ? Math.max(...rows.map((r) => r.pct)) : 0;
  const lowest = count ? Math.min(...rows.map((r) => r.pct)) : 0;
  const passed = rows.filter((r) => r.pct >= 60).length;
  const passRate = percent(passed, count);

  // متوسط لكل مادة
  const bySubject = new Map<string, { name: string; total: number; count: number }>();
  for (const r of rows) {
    const name = r.g.exam.subject.name;
    const cur = bySubject.get(name) ?? { name, total: 0, count: 0 };
    cur.total += r.pct;
    cur.count += 1;
    bySubject.set(name, cur);
  }
  const subjects = Array.from(bySubject.values())
    .map((s) => ({ name: s.name, avg: Math.round(s.total / s.count), count: s.count }))
    .sort((a, b) => b.avg - a.avg);

  const chartData = [...rows]
    .reverse()
    .slice(-8)
    .map((r) => ({
      label: r.g.exam.subject.name.length > 8 ? `${r.g.exam.subject.name.slice(0, 7)}…` : r.g.exam.subject.name,
      value: r.pct,
      highlight: r.pct >= 90,
    }));

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          title={user.role === "PARENT" ? "نتائج الأبناء" : "نتائجي"}
          subtitle={`${selected.name} · ${selected.classRoom ? classLabel(selected.classRoom) : "غير مسند"} · الاختبارات المنشورة فقط`}
          actions={<PrintButton label="طباعة بطاقة النتائج / PDF" />}
        />

        {targets.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-500">اختر الابن / الابنة:</span>
            {targets.map((t) => (
              <Link
                key={t.id}
                href={`/results?childId=${t.id}`}
                className={`badge px-3 py-1.5 ${
                  t.id === selected.id
                    ? "bg-brand-600 text-white"
                    : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                }`}
              >
                {t.name}
              </Link>
            ))}
          </div>
        )}
      </div>

      {count === 0 ? (
        <div className="card">
          <EmptyState
            icon={<FileText className="h-7 w-7" />}
            title="لم تُنشر أي نتائج بعد"
            description={`لم يتم نشر نتائج اختبارات لـ ${selected.name} حتى الآن. ستظهر النتائج هنا فور نشرها من إدارة المدرسة أو المعلم، مع إشعار تلقائي لكم.`}
            action={
              <Link href={user.role === "PARENT" ? "/children" : "/dashboard"} className="btn-secondary">
                العودة إلى {user.role === "PARENT" ? "أبنائي" : "لوحتي"}
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 no-print">
            <StatCard title="المتوسط العام" value={`${avgPct}%`} hint={`تقدير ${avgLetter.label}`} icon={<Award className="h-5 w-5" />} tone="brand" />
            <StatCard title="الاختبارات المنشورة" value={count.toLocaleString("en-US")} hint={`${subjects.length} مادة دراسية`} icon={<BookOpen className="h-5 w-5" />} tone="sky" />
            <StatCard title="أعلى / أدنى نتيجة" value={`${highest}% / ${lowest}%`} hint="حسب النسبة المئوية" icon={<TrendingUp className="h-5 w-5" />} tone="violet" />
            <StatCard title="نسبة النجاح" value={`${passRate}%`} hint={`${passed} ناجح من ${count} اختباراً`} icon={<CheckCircle2 className="h-5 w-5" />} tone={passRate >= 60 ? "amber" : "rose"} />
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <div className="print-area card overflow-hidden xl:col-span-2">
              <PrintHeader
                schoolName={user.schoolName}
                title="بطاقة نتائج الطالب"
                subtitle={`${selected.name} · ${selected.classRoom ? classLabel(selected.classRoom) : ""}`}
                meta={`رقم الطالب: ${selected.studentNo}`}
              />

              <div className="flex flex-col gap-4 border-b border-slate-100 bg-gradient-to-l from-brand-50/60 to-white p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3.5">
                  <div className="print:hidden">
                    <Avatar name={selected.name} size="lg" />
                  </div>
                  <div>
                    <h2 className="text-lg font-black text-slate-900">{selected.name}</h2>
                    <p className="mt-0.5 text-xs font-semibold text-slate-500">
                      {user.schoolName} · {selected.classRoom ? classLabel(selected.classRoom) : "غير مسند"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400" dir="ltr">رقم الطالب: {selected.studentNo}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-center">
                    <p className="text-[10px] font-bold text-slate-400">المتوسط العام</p>
                    <p className="text-2xl font-black text-brand-700">{avgPct}%</p>
                  </div>
                  <span className={`rounded-2xl px-4 py-2 text-sm font-black ${avgLetter.bg} ${avgLetter.color}`}>
                    {avgLetter.label}
                  </span>
                </div>
              </div>

              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>المادة</th>
                      <th>الاختبار</th>
                      <th>النوع</th>
                      <th>التاريخ</th>
                      <th>الدرجة</th>
                      <th>النسبة</th>
                      <th>التقدير</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, idx) => (
                      <tr key={r.g.id}>
                        <td className="text-xs text-slate-400">{idx + 1}</td>
                        <td className="text-xs font-extrabold text-slate-800">{r.g.exam.subject.name}</td>
                        <td className="text-xs text-slate-600">
                          {r.g.exam.title}
                          {r.g.note && <p className="mt-0.5 text-[10px] text-slate-400">ملاحظة: {r.g.note}</p>}
                        </td>
                        <td>
                          <span className="badge bg-violet-50 text-violet-700">{EXAM_TYPES[r.g.exam.type] ?? r.g.exam.type}</span>
                        </td>
                        <td className="whitespace-nowrap text-xs text-slate-500">{formatDate(r.g.exam.date)}</td>
                        <td className="text-xs font-extrabold text-slate-800" dir="ltr">
                          {r.g.score} / {r.g.exam.maxScore}
                        </td>
                        <td className="text-xs font-bold text-slate-600">{r.pct}%</td>
                        <td>
                          <span className={`badge ${r.letter.bg} ${r.letter.color}`}>{r.letter.label}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="hidden grid-cols-3 gap-8 px-6 pb-8 pt-12 text-center text-xs font-bold text-slate-500 print:grid">
                <div>
                  <div className="mx-auto mb-2 h-px w-36 bg-slate-300" />
                  ولي الأمر
                </div>
                <div>
                  <div className="mx-auto mb-2 h-px w-36 bg-slate-300" />
                  المرشد الطلابي
                </div>
                <div>
                  <div className="mx-auto mb-2 h-px w-36 bg-slate-300" />
                  مدير المدرسة
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-[10px] text-slate-400">
                <span>صدرت هذه البطاقة إلكترونياً من نظام {user.schoolName} عبر منصة مدرستي الذكية.</span>
                <span dir="ltr">{selected.studentNo}</span>
              </div>
            </div>

            <div className="space-y-5 no-print">
              <div className="card card-pad">
                <div className="mb-4 flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                    <TrendingUp className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="section-title">مؤشر الأداء</h2>
                    <p className="muted mt-0.5">نسب آخر الاختبارات</p>
                  </div>
                </div>
                {chartData.length > 0 ? (
                  <BarChart data={chartData} height={160} valueSuffix="%" />
                ) : (
                  <p className="text-xs text-slate-400">لا توجد بيانات كافية.</p>
                )}
              </div>

              <div className="card card-pad">
                <div className="mb-4 flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                    <BookOpen className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="section-title">المتوسط حسب المادة</h2>
                    <p className="muted mt-0.5">{subjects.length} مادة دراسية</p>
                  </div>
                </div>
                <div className="space-y-3.5">
                  {subjects.map((s) => {
                    const l = gradeLetter(s.avg);
                    return (
                      <div key={s.name}>
                        <div className="mb-1.5 flex items-center justify-between text-[11px]">
                          <span className="font-extrabold text-slate-700">
                            {s.name} <span className="font-semibold text-slate-400">({s.count} اختبار)</span>
                          </span>
                          <span className={`font-black ${l.color}`}>{s.avg}% · {l.label}</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${s.avg >= 90 ? "bg-emerald-500" : s.avg >= 75 ? "bg-brand-500" : s.avg >= 60 ? "bg-amber-500" : "bg-rose-500"}`}
                            style={{ width: `${s.avg}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <Alert tone="info">
                <p className="text-xs leading-relaxed">
                  {avgPct >= 90
                    ? "أداء متميز ما شاء الله! حافظ على هذا المستوى وواصل مراجعة الدروس أولاً بأول."
                    : avgPct >= 75
                      ? "أداء جيد جداً. ركّز على المواد ذات المتوسط الأقل لرفع معدلك العام أكثر."
                      : avgPct >= 60
                        ? "أداء مقبول. ننصح بزيادة وقت المراجعة وحل الواجبات بانتظام والاستعانة بالمعلمين عند الحاجة."
                        : "تحتاج إلى بذل مزيد من الجهد. تواصل مع معلميك وولي أمرك لوضع خطة مراجعة مناسبة."}
                </p>
              </Alert>

              <div className="flex items-start gap-3 rounded-2xl bg-slate-50 px-4 py-3.5 text-[11px] leading-relaxed text-slate-500">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <p>
                  تظهر في هذه الصفحة نتائج الاختبارات المنشورة فقط. الدرجات قابلة للتحديث إذا عدّلتها إدارة المدرسة قبل النشر. عدد الاختبارات المنشورة: {count}.
                </p>
              </div>
            </div>
          </div>

          <div className="hidden items-center justify-between text-[10px] text-slate-400 print:flex">
            <span>عدد الاختبارات: {count} · المتوسط العام: {avgPct}% · التقدير: {avgLetter.label}</span>
            <span>نظام مدرستي الذكية</span>
          </div>
        </>
      )}
    </div>
  );
}
