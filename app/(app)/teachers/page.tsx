import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Search, GraduationCap, Users, Wallet, BookOpen, Trash2, Download } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { deleteTeacherAction } from "@/app/actions/teachers";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { Alert } from "@/components/ui/Alert";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { formatDate, formatMoney, compactNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "المعلمون" };

export default async function TeachersPage({
  searchParams,
}: {
  searchParams: { q?: string; subjectId?: string; created?: string; deleted?: string };
}) {
  const user = await requireSchoolRole("SCHOOL_ADMIN");
  const schoolId = user.schoolId;
  const q = (searchParams.q ?? "").trim();
  const subjectId = (searchParams.subjectId ?? "").trim();

  const [teachers, subjects, totalTeachers, totalSubjects, payroll] = await Promise.all([
    prisma.teacher.findMany({
      where: {
        schoolId,
        ...(subjectId ? { subjectId } : {}),
        ...(q
          ? {
              OR: [
                { user: { name: { contains: q } } },
                { user: { email: { contains: q } } },
                { employeeNo: { contains: q } },
                { phone: { contains: q } },
              ],
            }
          : {}),
      },
      orderBy: { employeeNo: "asc" },
      include: {
        user: { select: { name: true, email: true, active: true } },
        subject: true,
        _count: { select: { timetable: true, homework: true } },
      },
    }),
    prisma.subject.findMany({ where: { schoolId }, orderBy: { name: "asc" } }),
    prisma.teacher.count({ where: { schoolId } }),
    prisma.subject.count({ where: { schoolId } }),
    prisma.teacher.aggregate({ where: { schoolId }, _sum: { salary: true }, _avg: { salary: true } }),
  ]);

  const totalPayroll = payroll._sum.salary ?? 0;
  const avgSalary = Math.round(payroll._avg.salary ?? 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="إدارة المعلمين"
        subtitle="بيانات المعلمين والمواد المسندة والرواتب والحسابات"
        actions={
          <>
            <a href="/api/export?type=teachers" className="btn-secondary">
              <Download className="h-4 w-4" />
              تصدير Excel
            </a>
            <Link href="/teachers/new" className="btn-primary">
              <Plus className="h-4 w-4" />
              إضافة معلم
            </Link>
          </>
        }
      />

      {searchParams.created && <Alert tone="success">تمت إضافة المعلم بنجاح وإنشاء حساب الدخول الخاص به.</Alert>}
      {searchParams.deleted && <Alert tone="success">تم حذف المعلم وحسابه من النظام.</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="إجمالي المعلمين" value={totalTeachers.toLocaleString("en-US")} hint="معلم مسجل في المدرسة" icon={<GraduationCap className="h-5 w-5" />} tone="brand" />
        <StatCard title="المواد الدراسية" value={totalSubjects.toLocaleString("en-US")} hint="مادة دراسية معتمدة" icon={<BookOpen className="h-5 w-5" />} tone="sky" />
        <StatCard title="إجمالي الرواتب" value={formatMoney(totalPayroll)} hint="شهرياً لجميع المعلمين" icon={<Wallet className="h-5 w-5" />} tone="violet" />
        <StatCard title="متوسط الراتب" value={formatMoney(avgSalary)} hint={`${compactNumber(totalPayroll)} ر.س إجمالي شهري`} icon={<Users className="h-5 w-5" />} tone="amber" />
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 p-4 sm:p-5">
          <form method="GET" className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="ابحث بالاسم أو البريد الإلكتروني أو الرقم الوظيفي..."
                className="input pr-10"
              />
            </div>
            <select name="subjectId" defaultValue={subjectId} className="input sm:w-56">
              <option value="">جميع المواد</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <button type="submit" className="btn-primary shrink-0">
              <Search className="h-4 w-4" />
              بحث
            </button>
            {(q || subjectId) && (
              <Link href="/teachers" className="btn-ghost shrink-0">مسح</Link>
            )}
          </form>
        </div>

        {teachers.length === 0 ? (
          <EmptyState
            icon={<GraduationCap className="h-7 w-7" />}
            title="لا يوجد معلمون مطابقون"
            description={q || subjectId ? "جرّب تغيير كلمات البحث أو المادة الدراسية." : "ابدأ بإضافة أول معلم إلى المدرسة."}
            action={
              !q && !subjectId ? (
                <Link href="/teachers/new" className="btn-primary">
                  <Plus className="h-4 w-4" />
                  إضافة معلم
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>المعلم</th>
                  <th>الرقم الوظيفي</th>
                  <th>المادة</th>
                  <th>المؤهل</th>
                  <th>الجوال</th>
                  <th>الحصص</th>
                  <th>الراتب</th>
                  <th>تاريخ التعيين</th>
                  <th>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {teachers.map((t, idx) => (
                  <tr key={t.id}>
                    <td className="text-xs text-slate-400">{idx + 1}</td>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={t.user.name} size="sm" />
                        <div>
                          <p className="text-xs font-bold text-slate-700">{t.user.name}</p>
                          <p className="text-[10px] text-slate-400" dir="ltr">{t.user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="text-xs font-semibold text-slate-500" dir="ltr">{t.employeeNo}</td>
                    <td>
                      {t.subject ? (
                        <span className="badge bg-brand-50 text-brand-700">{t.subject.name}</span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="text-xs text-slate-500">{t.qualification ?? "—"}</td>
                    <td className="text-xs text-slate-500" dir="ltr">{t.phone ?? "—"}</td>
                    <td className="text-xs text-slate-500">{t._count.timetable} حصة</td>
                    <td className="text-xs font-extrabold text-slate-700">{t.salary ? formatMoney(t.salary) : "—"}</td>
                    <td className="text-xs text-slate-500">{formatDate(t.hireDate)}</td>
                    <td>
                      <form action={deleteTeacherAction}>
                        <input type="hidden" name="teacherId" value={t.id} />
                        <ConfirmSubmit message={`سيتم حذف المعلم ${t.user.name} وحساب الدخول الخاص به وكل ما يرتبط به. هل أنت متأكد؟`}>
                          <Trash2 className="h-3.5 w-3.5" />
                          حذف
                        </ConfirmSubmit>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
