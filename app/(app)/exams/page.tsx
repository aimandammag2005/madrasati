import Link from "next/link";
import type { Metadata } from "next";
import {
  Plus,
  BookOpen,
  CheckCircle2,
  Clock,
  Award,
  CalendarDays,
  ArrowLeft,
  Users,
  FileEdit,
  Filter,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Alert } from "@/components/ui/Alert";
import { formatDate, classLabel, percent } from "@/lib/utils";
import { EXAM_TYPES } from "@/lib/constants";

export const metadata: Metadata = { title: "الاختبارات والدرجات" };

export default async function ExamsPage({
  searchParams,
}: {
  searchParams: { classId?: string; status?: string; deleted?: string; error?: string };
}) {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "TEACHER");
  const schoolId = user.schoolId;
  const today = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());

  let accessibleClasses: { id: string; name: string; gradeLevel: { name: string } }[] = [];
  let teacherClassIds: string[] = [];

  if (user.role === "SCHOOL_ADMIN") {
    accessibleClasses = await prisma.classRoom.findMany({
      where: { schoolId },
      orderBy: [{ gradeLevel: { order: "asc" } }, { name: "asc" }],
      select: { id: true, name: true, gradeLevel: { select: { name: true } } },
    });
  } else {
    const teacher = await prisma.teacher.findUnique({ where: { userId: user.id } });
    if (teacher) {
      const slots = await prisma.timetableSlot.findMany({
        where: { schoolId, teacherId: teacher.id },
        distinct: ["classRoomId"],
        select: {
          classRoom: { select: { id: true, name: true, gradeLevel: { select: { name: true } } } },
        },
      });
      accessibleClasses = slots.map((s) => s.classRoom);
      teacherClassIds = accessibleClasses.map((c) => c.id);
    }
  }

  const examWhere =
    user.role === "TEACHER"
      ? {
          schoolId,
          OR: [{ classRoomId: { in: teacherClassIds } }, { createdById: user.id }],
        }
      : { schoolId };

  const [allExams, studentCounts] = await Promise.all([
    prisma.exam.findMany({
      where: examWhere,
      orderBy: { date: "desc" },
      include: {
        subject: true,
        classRoom: { include: { gradeLevel: true } },
        grades: { select: { score: true } },
      },
    }),
    prisma.student.groupBy({
      by: ["classRoomId"],
      where: { schoolId, status: "ACTIVE" },
      _count: { _all: true },
    }),
  ]);

  const studentCountMap = new Map(studentCounts.map((c) => [c.classRoomId ?? "", c._count._all]));

  const filteredExams = allExams.filter((e) => {
    if (searchParams.classId && e.classRoomId !== searchParams.classId) return false;
    if (searchParams.status === "published" && !e.published) return false;
    if (searchParams.status === "draft" && e.published) return false;
    return true;
  });

  const publishedCount = allExams.filter((e) => e.published).length;
  const draftCount = allExams.filter((e) => !e.published).length;
  const upcomingCount = allExams.filter((e) => new Date(e.date) >= today).length;
  const gradedExams = allExams.filter((e) => e.grades.length > 0);
  const avgPercent = gradedExams.length
    ? Math.round(
        gradedExams.reduce(
          (sum, e) => sum + (e.grades.reduce((s, g) => s + g.score, 0) / e.grades.length / (e.maxScore || 100)) * 100,
          0
        ) / gradedExams.length
      )
    : 0;

  const isFiltered = Boolean(searchParams.classId || searchParams.status);

  return (
    <div className="space-y-6">
      <PageHeader
        title="الاختبارات والدرجات"
        subtitle={user.role === "TEACHER" ? "اختبارات فصولك: إنشاء، إدخال الدرجات، ونشر النتائج" : "إدارة الاختبارات وإدخال الدرجات ونشر النتائج للطلاب وأولياء الأمور"}
        actions={
          <Link href="/exams/new" className="btn-primary">
            <Plus className="h-4 w-4" />
            اختبار جديد
          </Link>
        }
      />

      {searchParams.deleted && <Alert tone="success">تم حذف الاختبار وجميع درجاته بنجاح.</Alert>}
      {searchParams.error === "forbidden" && <Alert tone="error">ليس لديك صلاحية للوصول إلى هذا الاختبار.</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="إجمالي الاختبارات" value={allExams.length.toLocaleString("en-US")} hint={`${accessibleClasses.length} فصلاً متاحاً`} icon={<BookOpen className="h-5 w-5" />} tone="brand" />
        <StatCard title="اختبارات منشورة" value={publishedCount.toLocaleString("en-US")} hint="ظهرت نتائجها للطلاب" icon={<CheckCircle2 className="h-5 w-5" />} tone="sky" />
        <StatCard title="بانتظار النشر" value={draftCount.toLocaleString("en-US")} hint="مسودات أو بانتظار إدخال الدرجات" icon={<FileEdit className="h-5 w-5" />} tone="amber" />
        <StatCard title="متوسط الأداء العام" value={`${avgPercent}%`} hint={`${upcomingCount} اختباراً قادماً`} icon={<Award className="h-5 w-5" />} tone="violet" />
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 p-4 sm:p-5">
          <form method="GET" className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-1 items-center gap-2 text-xs font-bold text-slate-500">
              <Filter className="h-4 w-4 text-slate-400" />
              تصفية الاختبارات
            </div>
            <select name="classId" defaultValue={searchParams.classId ?? ""} className="input sm:w-60">
              <option value="">جميع الفصول</option>
              {accessibleClasses.map((c) => (
                <option key={c.id} value={c.id}>{classLabel(c)}</option>
              ))}
            </select>
            <select name="status" defaultValue={searchParams.status ?? ""} className="input sm:w-44">
              <option value="">جميع الحالات</option>
              <option value="published">منشورة</option>
              <option value="draft">غير منشورة</option>
            </select>
            <button type="submit" className="btn-primary shrink-0">
              <Filter className="h-4 w-4" />
              تطبيق
            </button>
            {isFiltered && (
              <Link href="/exams" className="btn-ghost shrink-0">مسح</Link>
            )}
          </form>
        </div>

        {filteredExams.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-7 w-7" />}
            title={isFiltered ? "لا توجد اختبارات مطابقة للتصفية" : "لا توجد اختبارات بعد"}
            description={
              isFiltered
                ? "جرّب تغيير الفصل أو الحالة."
                : user.role === "TEACHER"
                  ? "ابدأ بإنشاء اختبار لفصولك وحدد المادة والتاريخ والدرجة الكاملة."
                  : "ابدأ بإنشاء أول اختبار للمدرسة ثم أدخل الدرجات وانشر النتائج."
            }
            action={
              !isFiltered ? (
                <Link href="/exams/new" className="btn-primary">
                  <Plus className="h-4 w-4" />
                  إنشاء اختبار جديد
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>الاختبار</th>
                  <th>النوع</th>
                  <th>المادة</th>
                  <th>الفصل</th>
                  <th>التاريخ</th>
                  <th>إدخال الدرجات</th>
                  <th>المتوسط</th>
                  <th>الحالة</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filteredExams.map((exam) => {
                  const totalStudents = studentCountMap.get(exam.classRoomId) ?? 0;
                  const entered = exam.grades.length;
                  const avg = entered ? Math.round(exam.grades.reduce((s, g) => s + g.score, 0) / entered) : null;
                  const avgPct = avg !== null ? Math.round((avg / (exam.maxScore || 100)) * 100) : null;
                  const isUpcoming = new Date(exam.date) >= today;
                  return (
                    <tr key={exam.id}>
                      <td>
                        <Link href={`/exams/${exam.id}`} className="text-xs font-extrabold text-slate-800 hover:text-brand-600">
                          {exam.title}
                        </Link>
                        <p className="mt-0.5 text-[10px] text-slate-400">الدرجة الكاملة {exam.maxScore}</p>
                      </td>
                      <td>
                        <span className="badge bg-violet-50 text-violet-700">{EXAM_TYPES[exam.type] ?? exam.type}</span>
                      </td>
                      <td className="text-xs text-slate-500">{exam.subject.name}</td>
                      <td className="text-xs text-slate-500">{classLabel(exam.classRoom)}</td>
                      <td>
                        <span className={`inline-flex items-center gap-1 text-xs font-semibold ${isUpcoming ? "text-brand-700" : "text-slate-500"}`}>
                          {isUpcoming && <CalendarDays className="h-3.5 w-3.5" />}
                          {formatDate(exam.date)}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${entered === 0 ? "bg-slate-100 text-slate-500" : entered < totalStudents ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>
                          <Users className="h-3 w-3" />
                          {entered} / {totalStudents}
                        </span>
                      </td>
                      <td className="text-xs font-extrabold text-slate-700">
                        {avg !== null ? (
                          <>
                            {avg} <span className="text-[10px] font-semibold text-slate-400">({avgPct}%)</span>
                          </>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td>
                        {exam.published ? (
                          <span className="badge bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                            <CheckCircle2 className="h-3 w-3" />
                            منشور
                          </span>
                        ) : (
                          <span className="badge bg-amber-50 text-amber-700 ring-1 ring-amber-200">
                            <Clock className="h-3 w-3" />
                            غير منشور
                          </span>
                        )}
                      </td>
                      <td>
                        <Link href={`/exams/${exam.id}`} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold text-brand-600 hover:bg-brand-50">
                          {exam.published ? "عرض النتيجة" : entered > 0 ? "استكمال الدرجات" : "إدخال الدرجات"}
                          <ArrowLeft className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
