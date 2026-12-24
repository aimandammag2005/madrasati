import Link from "next/link";
import type { Metadata } from "next";
import {
  FileBarChart,
  Users,
  GraduationCap,
  ClipboardCheck,
  UserX,
  BookOpenCheck,
  TrendingUp,
  Wallet,
  ReceiptText,
  Award,
  Download,
  Printer,
  FileSpreadsheet,
  Lock,
  Info,
  ArrowLeft,
  CalendarDays,
  Table2,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { allowedReportTypes, buildSchoolReport, type ReportSummaryItem } from "@/lib/reports";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { Avatar } from "@/components/ui/Avatar";
import { PrintButton } from "@/components/print/PrintButton";
import { PrintHeader } from "@/components/print/PrintHeader";
import { formatDate, formatDateTime } from "@/lib/utils";
import { ROLE_LABELS } from "@/lib/constants";

export const metadata: Metadata = { title: "التقارير" };

const REPORT_META: Record<
  string,
  { description: string; icon: React.ComponentType<{ className?: string }>; tone: string }
> = {
  students: { description: "قوائم الطلاب المسجلين مع الفصول وأولياء الأمور وحالات القيد.", icon: Users, tone: "bg-brand-50 text-brand-600" },
  teachers: { description: "بيانات الهيئة التعليمية والمواد المسندة والرواتب والمؤهلات.", icon: GraduationCap, tone: "bg-sky-50 text-sky-600" },
  attendance: { description: "سجل الحضور والغياب والتأخير والأعذار خلال الفترة المسجلة.", icon: ClipboardCheck, tone: "bg-emerald-50 text-emerald-600" },
  absences: { description: "حالات الغياب بعذر وبدون عذر مع الملاحظات ومن سجّلها.", icon: UserX, tone: "bg-rose-50 text-rose-600" },
  grades: { description: "درجات الاختبارات للطلاب مع النسب والتقديرات وحالة النشر.", icon: BookOpenCheck, tone: "bg-violet-50 text-violet-600" },
  performance: { description: "ترتيب الطلاب حسب المتوسط العام ونسب الحضور ومستوى كل طالب.", icon: TrendingUp, tone: "bg-amber-50 text-amber-600" },
  fees: { description: "الفواتير الصادرة والمبالغ المحصلة والمتبقية ونسب التحصيل.", icon: Wallet, tone: "bg-brand-50 text-brand-700" },
  expenses: { description: "المصروفات التشغيلية حسب البنود والفترات وإجمالياتها.", icon: ReceiptText, tone: "bg-orange-50 text-orange-600" },
  certificates: { description: "توصيات الشهادات والتقديرات للطلاب النشطين حسب النتائج المنشورة.", icon: Award, tone: "bg-violet-50 text-violet-700" },
};

const SUMMARY_TONE: Record<NonNullable<ReportSummaryItem["tone"]>, "brand" | "sky" | "violet" | "amber" | "rose"> = {
  brand: "brand",
  sky: "sky",
  violet: "violet",
  amber: "amber",
  rose: "rose",
  emerald: "amber",
  slate: "brand",
};

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: { type?: string };
}) {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "TEACHER", "ACCOUNTANT", "PARENT");
  const allowed = allowedReportTypes(user.role);
  const requested = searchParams.type ?? "";
  const activeType = allowed.some((r) => r.code === requested) ? requested : "";
  const disallowed = Boolean(requested && !activeType);

  let report: Awaited<ReturnType<typeof buildSchoolReport>> | null = null;
  if (activeType) {
    try {
      report = await buildSchoolReport(user, activeType);
    } catch {
      report = null;
    }
  }

  // إحصاءات سريعة للصفحة الرئيسية للتقارير
  const schoolId = user.schoolId;
  const [studentCount, teacherCount, invoiceAgg, absenceCount] = await Promise.all([
    prisma.student.count({ where: { schoolId } }),
    prisma.teacher.count({ where: { schoolId } }),
    prisma.invoice.aggregate({ where: { schoolId }, _sum: { amount: true, paidAmount: true }, _count: { _all: true } }),
    prisma.attendance.count({ where: { schoolId, status: { in: ["ABSENT", "EXCUSED"] } } }),
  ]);

  const activeMeta = activeType ? REPORT_META[activeType] : null;
  const canPrint = Boolean(report && report.rows.length > 0);

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          title="التقارير والإحصاءات"
          subtitle={`تقارير ${user.schoolName} · ${ROLE_LABELS[user.role] ?? user.role} · تصدير Excel وطباعة PDF`}
          actions={
            activeType && report ? (
              <>
                <a href={`/api/export?type=${activeType}`} className="btn-secondary">
                  <FileSpreadsheet className="h-4 w-4" />
                  تصدير Excel (CSV)
                </a>
                <PrintButton label="طباعة / PDF" />
              </>
            ) : undefined
          }
        />
      </div>

      {!activeType && (
        <>
          {disallowed && (
            <Alert tone="error">
              <p className="text-xs font-bold leading-relaxed">
                التقرير المطلوب غير متاح لدورك ({ROLE_LABELS[user.role] ?? user.role}). اختر أحد التقارير المتاحة أدناه.
              </p>
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 no-print">
            <StatCard title="الطلاب" value={studentCount.toLocaleString("en-US")} hint="إجمالي الطلاب المقيدين" icon={<Users className="h-5 w-5" />} tone="brand" />
            <StatCard title="المعلمون" value={teacherCount.toLocaleString("en-US")} hint="الهيئة التعليمية" icon={<GraduationCap className="h-5 w-5" />} tone="sky" />
            <StatCard
              title="الفواتير الصادرة"
              value={(invoiceAgg._count._all ?? 0).toLocaleString("en-US")}
              hint={`المحصّل ${(invoiceAgg._sum.paidAmount ?? 0).toLocaleString("en-US")} ر.س`}
              icon={<Wallet className="h-5 w-5" />}
              tone="violet"
            />
            <StatCard title="حالات الغياب" value={absenceCount.toLocaleString("en-US")} hint="غياب بعذر وبدون عذر" icon={<UserX className="h-5 w-5" />} tone="amber" />
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="section-title">التقارير المتاحة لدورك</h2>
              <span className="badge bg-slate-100 text-slate-600">
                <FileBarChart className="h-3.5 w-3.5" />
                {allowed.length} تقرير
              </span>
            </div>
            {allowed.length === 0 ? (
              <div className="card">
                <EmptyState
                  icon={<Lock className="h-7 w-7" />}
                  title="لا توجد تقارير متاحة لدورك"
                  description="يمكنك متابعة بياناتك من الصفحات المخصصة لحسابك."
                />
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {allowed.map((r) => {
                  const meta = REPORT_META[r.code] ?? {
                    description: "تقرير تفصيلي من بيانات المدرسة.",
                    icon: FileBarChart,
                    tone: "bg-slate-100 text-slate-600",
                  };
                  const Icon = meta.icon;
                  return (
                    <Link
                      key={r.code}
                      href={`/reports?type=${r.code}`}
                      className="card card-pad group flex flex-col transition hover:border-brand-200 hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${meta.tone}`}>
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="rounded-lg p-1.5 text-slate-300 transition group-hover:bg-brand-50 group-hover:text-brand-600">
                          <ArrowLeft className="h-4 w-4" />
                        </span>
                      </div>
                      <h3 className="mt-3.5 text-sm font-extrabold text-slate-800 group-hover:text-brand-700">{r.title}</h3>
                      <p className="mt-1 flex-1 text-[11px] leading-relaxed text-slate-500">{meta.description}</p>
                      <div className="mt-3.5 flex items-center gap-2 border-t border-slate-100 pt-3 text-[10px] font-bold text-slate-400">
                        <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                        <span className="text-slate-200">·</span>
                        <Printer className="h-3.5 w-3.5" /> طباعة PDF
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-start gap-3 rounded-2xl bg-slate-50 px-4 py-3.5 text-[11px] leading-relaxed text-slate-500">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <p>
              تُبنى جميع التقارير مباشرة من بيانات مدرستك فقط ({user.schoolName}) وتُطبّق صلاحيات الدور تلقائياً: المعلم يرى فصوله المسندة، وولي الأمر يرى أبناءه فقط.
              ملفات Excel تُصدَّر بصيغة CSV بترميز UTF-8 متوافق مع Microsoft Excel العربي.
            </p>
          </div>
        </>
      )}

      {activeType && !report && (
        <div className="card">
          <EmptyState
            icon={<Lock className="h-7 w-7" />}
            title="تعذّر إنشاء التقرير"
            description="قد لا تملك صلاحية الوصول إلى هذا التقرير أو أن نوعه غير معروف."
            action={
              <Link href="/reports" className="btn-secondary">
                العودة إلى قائمة التقارير
              </Link>
            }
          />
        </div>
      )}

      {activeType && report && (
        <>
          <div className="no-print flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/reports"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-brand-600"
            >
              <ArrowLeft className="h-3.5 w-3.5 rotate-180" />
              جميع التقارير
            </Link>
            <div className="flex flex-wrap items-center gap-1.5">
              {allowed.map((r) => (
                <Link
                  key={r.code}
                  href={`/reports?type=${r.code}`}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                    r.code === activeType
                      ? "bg-brand-600 text-white"
                      : "bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {r.title.replace("تقرير ", "").replace("شهادات الطلاب", "الشهادات")}
                </Link>
              ))}
            </div>
          </div>

          <Alert tone="info">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold leading-relaxed">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5" />
                تاريخ الإصدار: {formatDateTime(report.generatedAt)}
              </span>
              <span className="text-slate-300">|</span>
              <span>أصدره: {user.name}</span>
              <span className="text-slate-300">|</span>
              <span>عدد السجلات: {report.rows.length.toLocaleString("en-US")}</span>
            </p>
          </Alert>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 no-print">
            {report.summary.map((item, idx) => (
              <StatCard
                key={`${item.label}-${idx}`}
                title={item.label}
                value={item.value}
                icon={<FileBarChart className="h-5 w-5" />}
                tone={SUMMARY_TONE[item.tone ?? "brand"] ?? "brand"}
              />
            ))}
          </div>

          <div className="card overflow-hidden print-area">
            <PrintHeader
              schoolName={user.schoolName ?? "المدرسة"}
              title={report.title}
              subtitle={report.subtitle}
              meta={`تاريخ الإصدار: ${formatDate(report.generatedAt)} · أصدره: ${user.name} (${ROLE_LABELS[user.role] ?? user.role})`}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 no-print">
              <div className="flex items-center gap-2.5">
                <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${activeMeta?.tone ?? "bg-brand-50 text-brand-600"}`}>
                  {activeMeta ? <activeMeta.icon className="h-5 w-5" /> : <FileBarChart className="h-5 w-5" />}
                </span>
                <div>
                  <h2 className="section-title">{report.title}</h2>
                  <p className="muted mt-0.5">{report.subtitle}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <a href={`/api/export?type=${activeType}`} className="btn-secondary btn-sm">
                  <Download className="h-3.5 w-3.5" />
                  Excel
                </a>
              </div>
            </div>

            {/* ملخص للطباعة */}
            <div className="hidden grid-cols-4 gap-3 border-b border-slate-100 px-5 py-4 print:grid">
              {report.summary.map((item, idx) => (
                <div key={`${item.label}-print-${idx}`} className="rounded-xl border border-slate-200 px-3 py-2">
                  <p className="text-[10px] font-bold text-slate-400">{item.label}</p>
                  <p className="mt-0.5 text-sm font-black text-slate-900">{item.value}</p>
                </div>
              ))}
            </div>

            {report.rows.length === 0 ? (
              <EmptyState
                icon={<Table2 className="h-7 w-7" />}
                title="لا توجد بيانات لهذا التقرير"
                description="لم تُسجَّل بيانات مطابقة حتى الآن. ستظهر السجلات هنا تلقائياً عند إضافتها في النظام."
                action={
                  <Link href="/reports" className="btn-secondary no-print">
                    تقرير آخر
                  </Link>
                }
              />
            ) : (
              <>
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        {report.headers.map((h) => (
                          <th key={h}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {report.rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className={
                                cIdx === 0
                                  ? "whitespace-nowrap text-xs font-bold text-slate-500"
                                  : "text-xs text-slate-600"
                              }
                            >
                              {typeof cell === "number" ? cell.toLocaleString("en-US") : String(cell)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3 text-[10px] text-slate-400">
                  <span>إجمالي السجلات: {report.rows.length.toLocaleString("en-US")}</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Avatar name={user.name} size="sm" />
                    {user.schoolName} · منصة مدرستي الذكية
                  </span>
                </div>
              </>
            )}

            <div className="hidden grid-cols-2 gap-10 px-6 pb-8 pt-10 text-center text-xs font-bold text-slate-500 print:grid">
              <div>
                <div className="mx-auto mb-2 h-px w-44 bg-slate-300" />
                إعداد: {user.name}
              </div>
              <div>
                <div className="mx-auto mb-2 h-px w-44 bg-slate-300" />
                مدير المدرسة
              </div>
            </div>
          </div>

          <div className="hidden items-center justify-between text-[10px] text-slate-400 print:flex">
            <span>{report.title} — {report.subtitle}</span>
            <span>منصة مدرستي الذكية · {formatDate(report.generatedAt)}</span>
          </div>

          {!canPrint && report.rows.length === 0 && (
            <p className="no-print text-center text-[11px] text-slate-400">
              يُفعَّل زر الطباعة عند توفر بيانات في التقرير.
            </p>
          )}
        </>
      )}
    </div>
  );
}
