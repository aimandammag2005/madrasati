import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Search, Users, Download, Eye, ArrowLeft, UserCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatCard } from "@/components/ui/StatCard";
import { formatDate } from "@/lib/utils";
import { STUDENT_STATUS } from "@/lib/constants";

export const metadata: Metadata = { title: "الطلاب" };

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: { q?: string; classId?: string };
}) {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "ACCOUNTANT", "TEACHER");
  const schoolId = user.schoolId!;
  const q = (searchParams.q ?? "").trim();
  const classId = (searchParams.classId ?? "").trim();
  const canManage = user.role === "SCHOOL_ADMIN";

  const [students, classes, totalCount, activeCount, maleCount] = await Promise.all([
    prisma.student.findMany({
      where: {
        schoolId,
        ...(classId ? { classRoomId: classId } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q } },
                { studentNo: { contains: q } },
                { guardianName: { contains: q } },
                { guardianPhone: { contains: q } },
              ],
            }
          : {}),
      },
      orderBy: { name: "asc" },
      take: 200,
      include: {
        classRoom: { include: { gradeLevel: true } },
        parent: { select: { name: true } },
      },
    }),
    prisma.classRoom.findMany({
      where: { schoolId },
      orderBy: [{ gradeLevel: { order: "asc" } }, { name: "asc" }],
      include: { gradeLevel: true },
    }),
    prisma.student.count({ where: { schoolId } }),
    prisma.student.count({ where: { schoolId, status: "ACTIVE" } }),
    prisma.student.count({ where: { schoolId, gender: "M" } }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="إدارة الطلاب"
        subtitle="سجل الطلاب، الصفوف، أولياء الأمور وحسابات البوابة"
        actions={
          <>
            <a href="/api/export?type=students" className="btn-secondary">
              <Download className="h-4 w-4" />
              تصدير Excel
            </a>
            {canManage && (
              <Link href="/students/new" className="btn-primary">
                <Plus className="h-4 w-4" />
                إضافة طالب
              </Link>
            )}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="إجمالي الطلاب" value={totalCount.toLocaleString("en-US")} hint="جميع الحالات" icon={<Users className="h-5 w-5" />} tone="brand" />
        <StatCard title="الطلاب النشطون" value={activeCount.toLocaleString("en-US")} hint={`${totalCount - activeCount} غير نشط أو متخرج`} icon={<UserCheck className="h-5 w-5" />} tone="sky" />
        <StatCard title="البنين" value={maleCount.toLocaleString("en-US")} hint={`${totalCount - maleCount} بنات`} icon={<Users className="h-5 w-5" />} tone="violet" />
        <StatCard title="الفصول الدراسية" value={classes.length.toLocaleString("en-US")} hint="شعب مسجلة في المدرسة" icon={<Users className="h-5 w-5" />} tone="amber" />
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
                placeholder="ابحث بالاسم، رقم الطالب، ولي الأمر أو الجوال..."
                className="input pr-10"
              />
            </div>
            <select name="classId" defaultValue={classId} className="input sm:w-60">
              <option value="">جميع الفصول</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.gradeLevel.name} - {c.name}
                </option>
              ))}
            </select>
            <button type="submit" className="btn-primary shrink-0">
              <Search className="h-4 w-4" />
              بحث
            </button>
            {(q || classId) && (
              <Link href="/students" className="btn-ghost shrink-0">مسح</Link>
            )}
          </form>
        </div>

        {students.length === 0 ? (
          <EmptyState
            icon={<Users className="h-7 w-7" />}
            title="لا يوجد طلاب مطابقون"
            description={q || classId ? "جرّب تغيير كلمات البحث أو الفصل الدراسي." : "ابدأ بإضافة أول طالب إلى المدرسة."}
            action={
              canManage && !q && !classId ? (
                <Link href="/students/new" className="btn-primary">
                  <Plus className="h-4 w-4" />
                  إضافة طالب
                </Link>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>الطالب</th>
                    <th>الصف / الشعبة</th>
                    <th>الجنس</th>
                    <th>ولي الأمر</th>
                    <th>جوال ولي الأمر</th>
                    <th>تاريخ التسجيل</th>
                    <th>الحالة</th>
                    <th>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s, idx) => {
                    const status = STUDENT_STATUS[s.status] ?? STUDENT_STATUS.ACTIVE;
                    return (
                      <tr key={s.id}>
                        <td className="text-xs text-slate-400">{idx + 1}</td>
                        <td>
                          <div className="flex items-center gap-2.5">
                            <Avatar name={s.name} size="sm" />
                            <div>
                              <p className="text-xs font-bold text-slate-700">{s.name}</p>
                              <p className="text-[10px] text-slate-400">{s.studentNo}</p>
                            </div>
                          </div>
                        </td>
                        <td className="text-xs text-slate-500">
                          {s.classRoom ? `${s.classRoom.gradeLevel.name} - ${s.classRoom.name}` : "غير مسند"}
                        </td>
                        <td className="text-xs text-slate-500">{s.gender === "F" ? "أنثى" : "ذكر"}</td>
                        <td className="text-xs text-slate-500">{s.parent?.name ?? s.guardianName ?? "—"}</td>
                        <td className="text-xs text-slate-500" dir="ltr">{s.guardianPhone ?? "—"}</td>
                        <td className="text-xs text-slate-500">{formatDate(s.enrollDate)}</td>
                        <td>
                          <span className={`badge ${status.classes}`}>{status.label}</span>
                        </td>
                        <td>
                          <div className="flex items-center gap-1">
                            <Link href={`/students/${s.id}`} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold text-brand-600 hover:bg-brand-50">
                              <Eye className="h-3.5 w-3.5" />
                              عرض
                            </Link>
                            <Link href={`/students/${s.id}`} className="inline-flex items-center gap-0.5 rounded-lg px-1.5 py-1.5 text-[11px] font-bold text-slate-400 hover:bg-slate-100">
                              <ArrowLeft className="h-3 w-3" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3.5 text-[11px] text-slate-400">
              <span>عرض {students.length} من {totalCount} طالب</span>
              {user.role !== "SCHOOL_ADMIN" && <span>صلاحية العرض فقط</span>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
