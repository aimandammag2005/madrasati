import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowRight,
  BookOpen,
  Users,
  Award,
  CheckCircle2,
  Save,
  Send,
  Trash2,
  CalendarDays,
  Clock,
  TrendingUp,
  AlertTriangle,
  FileText,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { saveGradesAction, publishExamAction, deleteExamAction } from "@/app/actions/exams";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { Alert } from "@/components/ui/Alert";
import { Avatar } from "@/components/ui/Avatar";
import { BarChart } from "@/components/charts/BarChart";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { formatDate, classLabel, gradeLetter, percent } from "@/lib/utils";
import { EXAM_TYPES, NOTIFICATION_TYPES } from "@/lib/constants";

export const metadata: Metadata = { title: "تفاصيل الاختبار" };

export default async function ExamDetailPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { saved?: string; published?: string; error?: string; student?: string; max?: string };
}) {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "TEACHER");
  const schoolId = user.schoolId;

  const exam = await prisma.exam.findFirst({
    where: { id: params.id, schoolId },
    include: {
      subject: true,
      classRoom: { include: { gradeLevel: true } },
      grades: true,
    },
  });
  if (!exam) notFound();

  if (user.role === "TEACHER" && exam.createdById !== user.id) {
    const teacher = await prisma.teacher.findUnique({ where: { userId: user.id } });
    const slot = teacher
      ? await prisma.timetableSlot.findFirst({
          where: { schoolId, teacherId: teacher.id, classRoomId: exam.classRoomId },
        })
      : null;
    if (!slot) redirect("/exams?error=forbidden");
  }

  const students = await prisma.student.findMany({
    where: { schoolId, classRoomId: exam.classRoomId, status: "ACTIVE" },
    orderBy: { name: "asc" },
    select: { id: true, name: true, studentNo: true },
  });

  const gradeMap = new Map(exam.grades.map((g) => [g.studentId, g]));
  const scores = exam.grades.map((g) => g.score);
  const entered = scores.length;
  const total = students.length;
  const avg = entered ? scores.reduce((s, v) => s + v, 0) / entered : 0;
  const avgPct = entered ? Math.round((avg / (exam.maxScore || 100)) * 100) : 0;
  const highest = entered ? Math.max(...scores) : 0;
  const lowest = entered ? Math.min(...scores) : 0;
  const passed = scores.filter((s) => (s / (exam.maxScore || 100)) * 100 >= 60).length;
  const passRate = percent(passed, entered);
  const avgLetter = gradeLetter(avgPct);

  const buckets = [
    { label: "ممتاز", min: 90, value: scores.filter((s) => (s / exam.maxScore) * 100 >= 90).length },
    { label: "جيد جداً", min: 80, value: scores.filter((s) => { const p = (s / exam.maxScore) * 100; return p >= 80 && p < 90; }).length },
    { label: "جيد", min: 70, value: scores.filter((s) => { const p = (s / exam.maxScore) * 100; return p >= 70 && p < 80; }).length },
    { label: "مقبول", min: 60, value: scores.filter((s) => { const p = (s / exam.maxScore) * 100; return p >= 60 && p < 70; }).length },
    { label: "ضعيف", min: 0, value: scores.filter((s) => (s / exam.maxScore) * 100 < 60).length },
  ];

  const canDelete = user.role === "SCHOOL_ADMIN" || exam.createdById === user.id;
  const formatted = (n: number) => (Number.isInteger(n) ? n.toLocaleString("en-US") : n.toFixed(1));

  return (
    <div className="space-y-6">
      <div>
        <Link href="/exams" className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-brand-600">
          <ArrowRight className="h-3.5 w-3.5" />
          العودة إلى الاختبارات
        </Link>
        <PageHeader
          title={exam.title}
          subtitle={`${exam.subject.name} · ${classLabel(exam.classRoom)} · ${EXAM_TYPES[exam.type] ?? exam.type}`}
          badge={
            exam.published ? (
              <span className="badge bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5" />
                منشور للطلاب
              </span>
            ) : (
              <span className="badge bg-amber-50 text-amber-700 ring-1 ring-amber-200">
                <Clock className="h-3.5 w-3.5" />
                غير منشور — مسودة
              </span>
            )
          }
          actions={
            <>
              {canDelete && (
                <form action={deleteExamAction}>
                  <input type="hidden" name="examId" value={exam.id} />
                  <ConfirmSubmit message={`سيتم حذف الاختبار «${exam.title}» وجميع الدرجات المسجلة فيه نهائياً. هل أنت متأكد؟`} className="btn-secondary btn-sm !text-rose-600 hover:!bg-rose-50">
                    <Trash2 className="h-3.5 w-3.5" />
                    حذف الاختبار
                  </ConfirmSubmit>
                </form>
              )}
              {!exam.published && entered > 0 && (
                <form action={publishExamAction}>
                  <input type="hidden" name="examId" value={exam.id} />
                  <ConfirmSubmit
                    message={`سيتم نشر نتيجة الاختبار وإظهارها لجميع الطلاب وأولياء الأمور وإرسال إشعارات لهم. هل أنت متأكد؟`}
                    className="btn-primary btn-sm"
                  >
                    <Send className="h-3.5 w-3.5" />
                    نشر النتيجة
                  </ConfirmSubmit>
                </form>
              )}
              {!exam.published && entered === 0 && (
                <button type="button" disabled className="btn-primary btn-sm cursor-not-allowed opacity-50" title="أدخل الدرجات أولاً ثم انشر النتيجة">
                  <Send className="h-3.5 w-3.5" />
                  نشر النتيجة
                </button>
              )}
            </>
          }
        />

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
            تاريخ الاختبار: <strong className="text-slate-700">{formatDate(exam.date)}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Award className="h-3.5 w-3.5 text-slate-400" />
            الدرجة الكاملة: <strong className="text-slate-700">{exam.maxScore}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-slate-400" />
            الفصل: <strong className="text-slate-700">{classLabel(exam.classRoom)}</strong>
          </span>
          {exam.createdByName && (
            <span className="inline-flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 text-slate-400" />
              أنشأه: <strong className="text-slate-700">{exam.createdByName}</strong>
            </span>
          )}
        </div>
      </div>

      {searchParams.saved && <Alert tone="success">تم حفظ الدرجات بنجاح. يمكنك مراجعتها ثم نشر النتيجة للطلاب.</Alert>}
      {searchParams.published && (
        <Alert tone="success">
          تم نشر النتيجة بنجاح وأُرسلت إشعارات للطلاب وأولياء الأمور. يمكنهم الآن الاطلاع على الدرجات من بواباتهم.
        </Alert>
      )}
      {searchParams.error === "score" && (
        <Alert tone="error">
          درجة الطالب {searchParams.student ?? "المحدد"} غير صالحة: يجب أن تكون رقماً بين 0 و {searchParams.max ?? exam.maxScore}.
        </Alert>
      )}
      {searchParams.error === "empty" && <Alert tone="error">لا يمكن نشر النتيجة قبل إدخال درجات الطلاب.</Alert>}
      {searchParams.error === "forbidden" && <Alert tone="error">ليس لديك صلاحية على هذا الاختبار.</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="الدرجات المدخلة" value={`${entered} / ${total}`} hint={`${percent(entered, total)}% من طلاب الفصل`} icon={<Users className="h-5 w-5" />} tone="brand" />
        <StatCard title="متوسط الدرجات" value={entered ? `${formatted(avg)} / ${exam.maxScore}` : "—"} hint={entered ? `${avgPct}% · تقدير ${avgLetter.label}` : "لم تُدخل درجات"} icon={<Award className="h-5 w-5" />} tone="sky" />
        <StatCard title="أعلى / أدنى درجة" value={entered ? `${formatted(highest)} / ${formatted(lowest)}` : "—"} hint={`الدرجة الكاملة ${exam.maxScore}`} icon={<TrendingUp className="h-5 w-5" />} tone="violet" />
        <StatCard title="نسبة النجاح" value={entered ? `${passRate}%` : "—"} hint={entered ? `${passed} ناجح من ${entered} طالباً (60%+)` : "بانتظار إدخال الدرجات"} icon={<CheckCircle2 className="h-5 w-5" />} tone={entered && passRate < 60 ? "rose" : "amber"} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card overflow-hidden xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="section-title">{exam.published ? "نتيجة الاختبار" : "إدخال درجات الطلاب"}</h2>
              <p className="muted mt-0.5">
                {exam.published
                  ? "النتيجة منشورة ومرئية للطلاب وأولياء الأمور"
                  : "أدخل درجة كل طالب (اترك الحقل فارغاً للطلاب غير الممتحنين) ثم اضغط حفظ الدرجات"}
              </p>
            </div>
            {!exam.published && entered > 0 && (
              <span className="badge bg-amber-50 text-amber-700">درجات محفوظة — بانتظار النشر</span>
            )}
          </div>

          {total === 0 ? (
            <div className="px-5 py-12 text-center">
              <Users className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-3 text-sm font-bold text-slate-600">لا يوجد طلاب نشطون في هذا الفصل</p>
              <p className="mt-1 text-xs text-slate-400">أضف الطلاب إلى الفصل ثم عد لإدخال الدرجات.</p>
            </div>
          ) : exam.published ? (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>الطالب</th>
                    <th>الدرجة</th>
                    <th>النسبة</th>
                    <th>التقدير</th>
                    <th>ملاحظة المعلم</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((st, idx) => {
                    const g = gradeMap.get(st.id);
                    const pct = g ? Math.round((g.score / (exam.maxScore || 100)) * 100) : 0;
                    const letter = g ? gradeLetter(g.score, exam.maxScore) : null;
                    return (
                      <tr key={st.id}>
                        <td className="text-xs text-slate-400">{idx + 1}</td>
                        <td>
                          <div className="flex items-center gap-2.5">
                            <Avatar name={st.name} size="sm" />
                            <div>
                              <p className="text-xs font-bold text-slate-700">{st.name}</p>
                              <p className="text-[10px] text-slate-400" dir="ltr">{st.studentNo}</p>
                            </div>
                          </div>
                        </td>
                        <td className="text-xs font-extrabold text-slate-800" dir="ltr">
                          {g ? `${formatted(g.score)} / ${exam.maxScore}` : <span className="text-slate-300">لم يدخل</span>}
                        </td>
                        <td className="text-xs text-slate-500">{g ? `${pct}%` : "—"}</td>
                        <td>
                          {letter ? <span className={`badge ${letter.bg} ${letter.color}`}>{letter.label}</span> : <span className="text-xs text-slate-300">—</span>}
                        </td>
                        <td className="text-xs text-slate-500">{g?.note ?? "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <form action={saveGradesAction}>
              <input type="hidden" name="examId" value={exam.id} />
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>الطالب</th>
                      <th>الدرجة من {exam.maxScore} *</th>
                      <th>ملاحظة (اختياري)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((st, idx) => {
                      const g = gradeMap.get(st.id);
                      return (
                        <tr key={st.id}>
                          <td className="text-xs text-slate-400">{idx + 1}</td>
                          <td>
                            <div className="flex items-center gap-2.5">
                              <Avatar name={st.name} size="sm" />
                              <div>
                                <p className="text-xs font-bold text-slate-700">{st.name}</p>
                                <p className="text-[10px] text-slate-400" dir="ltr">{st.studentNo}</p>
                              </div>
                            </div>
                          </td>
                          <td>
                            <input
                              type="number"
                              name={`score_${st.id}`}
                              min={0}
                              max={exam.maxScore}
                              step="0.5"
                              defaultValue={g ? g.score : ""}
                              placeholder="—"
                              className="input !w-28 !py-1.5 text-center !text-xs font-extrabold"
                              dir="ltr"
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              name={`note_${st.id}`}
                              defaultValue={g?.note ?? ""}
                              placeholder="ملاحظة عن مستوى الطالب..."
                              className="input !py-1.5 !text-xs"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-4">
                <p className="text-[11px] font-semibold text-slate-400">
                  الحفظ لا ينشر النتيجة. بعد الحفظ يمكنك نشر النتيجة للطلاب وأولياء الأمور.
                </p>
                <SubmitButton className="btn-primary btn-sm" pendingText="جارٍ حفظ الدرجات...">
                  <Save className="h-3.5 w-3.5" />
                  حفظ الدرجات
                </SubmitButton>
              </div>
            </form>
          )}
        </div>

        <div className="space-y-5">
          <div className="card card-pad">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="section-title">توزيع الدرجات</h2>
                <p className="muted mt-0.5">حسب التقديرات</p>
              </div>
              <BookOpen className="h-5 w-5 text-slate-300" />
            </div>
            {entered === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-400">
                ستظهر الإحصاءات بعد إدخال الدرجات.
              </p>
            ) : (
              <>
                <BarChart data={buckets.map((b) => ({ label: b.label, value: b.value }))} height={150} />
                <div className="mt-4 grid grid-cols-2 gap-2.5 text-center">
                  <div className="rounded-xl bg-emerald-50/70 px-3 py-2.5">
                    <p className="text-lg font-black text-emerald-700">{passed}</p>
                    <p className="text-[10px] font-bold text-emerald-600">طالب ناجح</p>
                  </div>
                  <div className="rounded-xl bg-rose-50/70 px-3 py-2.5">
                    <p className="text-lg font-black text-rose-700">{entered - passed}</p>
                    <p className="text-[10px] font-bold text-rose-600">يحتاج دعماً</p>
                  </div>
                </div>
              </>
            )}
          </div>

          {exam.published ? (
            <div className="card card-pad">
              <h2 className="section-title">إشعارات النشر</h2>
              <p className="muted mt-0.5">تم إرسال الإشعارات التالية عند النشر</p>
              <div className="mt-4 space-y-3">
                <div className={`flex items-start gap-2.5`}>
                  <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${NOTIFICATION_TYPES.EXAM.color}`}>
                    <Award className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-700">إشعار للطلاب</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                      «تم نشر نتيجة الاختبار» — {exam.title} ({exam.subject.name}): درجتك من {exam.maxScore}.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600`}>
                    <Users className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-700">إشعار لأولياء الأمور</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                      إشعار لأولياء أمور {classLabel(exam.classRoom)} بإتاحة النتيجة على بوابة ولي الأمر.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <Alert tone="info">
              <p className="text-xs leading-relaxed">
                عند نشر النتيجة: تظهر الدرجات في بوابة الطالب وولي الأمر، ويُرسل إشعار تلقائي لكل طالب وولي أمر،
                وتُسجل العملية في سجل العمليات.
              </p>
            </Alert>
          )}

          {!exam.published && entered > 0 && entered < total && (
            <div className="flex items-start gap-2.5 rounded-2xl bg-amber-50 px-4 py-3.5 text-[11px] font-semibold leading-relaxed text-amber-700 ring-1 ring-amber-100">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              لم تُدخل درجات {total - entered} طالباً. يمكنك النشر الآن وسيظهر هؤلاء الطلاب بدون درجة، أو استكمال الدرجات أولاً.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
