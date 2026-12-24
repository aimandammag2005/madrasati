import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowRight,
  Users,
  ClipboardCheck,
  Award,
  Wallet,
  Trash2,
  Phone,
  MapPin,
  CalendarDays,
  Mail,
  GraduationCap,
  CheckCircle2,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { updateStudentAction, deleteStudentAction } from "@/app/actions/students";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { Avatar } from "@/components/ui/Avatar";
import { ProgressBar } from "@/components/charts/ProgressBar";
import { StateForm } from "@/components/forms/StateForm";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { formatDate, formatMoney, percent, gradeLetter } from "@/lib/utils";
import { ATTENDANCE_STATUS, INVOICE_STATUS, STUDENT_STATUS } from "@/lib/constants";

export const metadata: Metadata = { title: "ملف الطالب" };

export default async function StudentProfilePage({ params }: { params: { id: string } }) {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "ACCOUNTANT", "TEACHER");
  const schoolId = user.schoolId;
  const canEdit = user.role === "SCHOOL_ADMIN";

  const student = await prisma.student.findFirst({
    where: { id: params.id, schoolId },
    include: {
      classRoom: { include: { gradeLevel: true } },
      parent: { include: { user: { select: { email: true, active: true } } } },
      user: { select: { email: true, active: true } },
      attendance: { orderBy: { date: "desc" }, take: 15 },
      grades: {
        orderBy: { exam: { date: "desc" } },
        include: { exam: { include: { subject: true } } },
      },
      invoices: { orderBy: { dueDate: "desc" } },
    },
  });

  if (!student) notFound();

  const [classes, parents] = canEdit
    ? await Promise.all([
        prisma.classRoom.findMany({
          where: { schoolId },
          orderBy: [{ gradeLevel: { order: "asc" } }, { name: "asc" }],
          include: { gradeLevel: true },
        }),
        prisma.parent.findMany({ where: { schoolId }, orderBy: { name: "asc" } }),
      ])
    : [[], []];

  const totalAtt = student.attendance.length ? student.attendance : [];
  const present = totalAtt.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
  const attendanceRate = percent(present, totalAtt.length);
  const absent = totalAtt.filter((a) => a.status === "ABSENT").length;
  const average = student.grades.length
    ? Math.round(
        student.grades.reduce((s, g) => s + (g.score / (g.exam.maxScore || 100)) * 100, 0) /
          student.grades.length
      )
    : 0;
  const letter = gradeLetter(average);
  const totalFees = student.invoices.reduce((s, i) => s + i.amount, 0);
  const paidFees = student.invoices.reduce((s, i) => s + i.paidAmount, 0);
  const outstanding = totalFees - paidFees;
  const status = STUDENT_STATUS[student.status] ?? STUDENT_STATUS.ACTIVE;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/students" className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-brand-600">
          <ArrowRight className="h-3.5 w-3.5" />
          العودة إلى الطلاب
        </Link>
        <PageHeader
          title="ملف الطالب"
          subtitle={`${student.name} · ${student.studentNo}`}
          actions={
            canEdit && (
              <form action={deleteStudentAction}>
                <input type="hidden" name="studentId" value={student.id} />
                <ConfirmSubmit message={`سيتم حذف الطالب ${student.name} وجميع سجلاته نهائياً. هل أنت متأكد؟`}>
                  <Trash2 className="h-4 w-4" />
                  حذف الطالب
                </ConfirmSubmit>
              </form>
            )
          }
        />
      </div>

      <div className="card card-pad">
        <div className="flex flex-wrap items-start gap-5">
          <Avatar name={student.name} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-black text-slate-900">{student.name}</h2>
              <span className={`badge ${status.classes}`}>{status.label}</span>
              {student.user && (
                <span className="badge bg-brand-50 text-brand-700">لديه حساب بوابة</span>
              )}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <GraduationCap className="h-3.5 w-3.5 text-slate-400" />
                {student.classRoom ? `${student.classRoom.gradeLevel.name} - ${student.classRoom.name}` : "غير مسند لصف"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                تاريخ الميلاد: {formatDate(student.birthDate)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-slate-400" />
                {student.gender === "F" ? "أنثى" : "ذكر"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ClipboardCheck className="h-3.5 w-3.5 text-slate-400" />
                مسجل منذ {formatDate(student.enrollDate)}
              </span>
              {student.guardianPhone && (
                <span className="inline-flex items-center gap-1.5" dir="ltr">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  {student.guardianPhone}
                </span>
              )}
              {student.address && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {student.address}
                </span>
              )}
              {student.user && (
                <span className="inline-flex items-center gap-1.5" dir="ltr">
                  <Mail className="h-3.5 w-3.5 text-slate-400" />
                  {student.user.email}
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <span className="text-[11px] font-bold text-slate-400">المعدل العام</span>
            <span className="text-3xl font-black text-slate-900">{average}%</span>
            <span className={`badge ${letter.bg} ${letter.color}`}>{letter.label}</span>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="نسبة الحضور"
          value={`${attendanceRate}%`}
          hint={`${absent} يوم غياب في آخر ${student.attendance.length} سجلاً`}
          icon={<ClipboardCheck className="h-5 w-5" />}
          tone="brand"
        />
        <StatCard
          title="عدد الاختبارات"
          value={student.grades.length.toLocaleString("en-US")}
          hint={`متوسط الدرجات ${average}%`}
          icon={<Award className="h-5 w-5" />}
          tone="violet"
        />
        <StatCard
          title="إجمالي الرسوم"
          value={formatMoney(totalFees)}
          hint={`المسدّد ${formatMoney(paidFees)}`}
          icon={<Wallet className="h-5 w-5" />}
          tone="sky"
        />
        <StatCard
          title="المتبقي"
          value={formatMoney(outstanding)}
          hint={outstanding > 0 ? "مستحقات غير مسددة" : "لا توجد مستحقات"}
          icon={<Wallet className="h-5 w-5" />}
          tone={outstanding > 0 ? "amber" : "brand"}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between px-5 pt-5">
              <div>
                <h2 className="section-title">الدرجات</h2>
                <p className="muted mt-0.5">آخر نتائج الاختبارات المسجلة</p>
              </div>
              <Award className="h-5 w-5 text-slate-300" />
            </div>
            <div className="table-scroll mt-4">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>الاختبار</th>
                    <th>المادة</th>
                    <th>التاريخ</th>
                    <th>الدرجة</th>
                    <th>النسبة</th>
                    <th>التقدير</th>
                  </tr>
                </thead>
                <tbody>
                  {student.grades.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-xs text-slate-400">لا توجد درجات مسجلة.</td>
                    </tr>
                  )}
                  {student.grades.map((g) => {
                    const pct = Math.round((g.score / (g.exam.maxScore || 100)) * 100);
                    const gl = gradeLetter(g.score, g.exam.maxScore);
                    return (
                      <tr key={g.id}>
                        <td className="text-xs font-bold text-slate-700">{g.exam.title}</td>
                        <td className="text-xs text-slate-500">{g.exam.subject.name}</td>
                        <td className="text-xs text-slate-500">{formatDate(g.exam.date)}</td>
                        <td className="text-xs font-extrabold text-slate-800" dir="ltr">{g.score} / {g.exam.maxScore}</td>
                        <td className="text-xs text-slate-500">{pct}%</td>
                        <td><span className={`badge ${gl.bg} ${gl.color}`}>{gl.label}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="flex items-center justify-between px-5 pt-5">
              <div>
                <h2 className="section-title">سجل الحضور الأخير</h2>
                <p className="muted mt-0.5">آخر 15 يوماً دراسياً</p>
              </div>
              <ClipboardCheck className="h-5 w-5 text-slate-300" />
            </div>
            <div className="table-scroll mt-4">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>التاريخ</th>
                    <th>الحالة</th>
                    <th>ملاحظة</th>
                    <th>سجّله</th>
                  </tr>
                </thead>
                <tbody>
                  {student.attendance.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-xs text-slate-400">لا توجد سجلات حضور.</td>
                    </tr>
                  )}
                  {student.attendance.map((a) => {
                    const st = ATTENDANCE_STATUS[a.status] ?? ATTENDANCE_STATUS.PRESENT;
                    return (
                      <tr key={a.id}>
                        <td className="text-xs font-semibold text-slate-600">{formatDate(a.date)}</td>
                        <td><span className={`badge ${st.classes}`}>{st.label}</span></td>
                        <td className="text-xs text-slate-500">{a.note ?? "—"}</td>
                        <td className="text-xs text-slate-500">{a.recordedByName ?? "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="flex items-center justify-between px-5 pt-5">
              <div>
                <h2 className="section-title">الرسوم والفواتير</h2>
                <p className="muted mt-0.5">سجل الفواتير المالية للطالب</p>
              </div>
              <Wallet className="h-5 w-5 text-slate-300" />
            </div>
            <div className="table-scroll mt-4">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>الفاتورة</th>
                    <th>الاستحقاق</th>
                    <th>المبلغ</th>
                    <th>المسدّد</th>
                    <th>الحالة</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {student.invoices.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-xs text-slate-400">لا توجد فواتير.</td>
                    </tr>
                  )}
                  {student.invoices.map((inv) => {
                    const st = INVOICE_STATUS[inv.status] ?? INVOICE_STATUS.UNPAID;
                    return (
                      <tr key={inv.id}>
                        <td className="text-xs font-bold text-slate-700">{inv.title}</td>
                        <td className="text-xs text-slate-500">{formatDate(inv.dueDate)}</td>
                        <td className="text-xs font-extrabold text-slate-800">{formatMoney(inv.amount)}</td>
                        <td className="text-xs text-emerald-600">{formatMoney(inv.paidAmount)}</td>
                        <td><span className={`badge ${st.classes}`}>{st.label}</span></td>
                        <td>
                          <Link href={`/invoices/${inv.id}`} className="text-[11px] font-bold text-brand-600 hover:underline">عرض</Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="card card-pad">
            <h2 className="section-title">ولي الأمر</h2>
            {student.parent ? (
              <div className="mt-4 space-y-3 text-xs">
                <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                  <Avatar name={student.parent.name} size="sm" />
                  <div className="min-w-0">
                    <p className="font-bold text-slate-800">{student.parent.name}</p>
                    <p className="text-[11px] text-slate-400">{student.parent.relation ?? "ولي أمر"}</p>
                  </div>
                </div>
                {student.parent.phone && (
                  <p className="flex items-center gap-2 text-slate-600"><Phone className="h-3.5 w-3.5 text-slate-400" /><span dir="ltr">{student.parent.phone}</span></p>
                )}
                {student.parent.user?.email && (
                  <p className="flex items-center gap-2 text-slate-600" dir="ltr"><Mail className="h-3.5 w-3.5 text-slate-400" />{student.parent.user.email}</p>
                )}
                <p className="flex items-center gap-1.5 text-[11px] text-emerald-600">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  حساب ولي الأمر مرتبط بالبوابة
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-2 text-xs text-slate-500">
                <p>لا يوجد حساب ولي أمر مسجل.</p>
                {student.guardianName && <p>ولي الأمر المدخل: <span className="font-bold text-slate-700">{student.guardianName}</span></p>}
                {student.guardianPhone && <p dir="ltr" className="text-right">{student.guardianPhone}</p>}
              </div>
            )}
          </div>

          <div className="card card-pad">
            <h2 className="section-title">نسبة سداد الرسوم</h2>
            <p className="mt-3 text-2xl font-black text-slate-900">{formatMoney(outstanding)}</p>
            <p className="muted mt-0.5 text-xs">المتبقي من أصل {formatMoney(totalFees)}</p>
            <div className="mt-4">
              <ProgressBar value={percent(paidFees, totalFees)} />
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-slate-400">
              <span>المسدّد {formatMoney(paidFees)}</span>
              <span>{percent(paidFees, totalFees)}%</span>
            </div>
          </div>

          {canEdit ? (
            <div className="card card-pad">
              <h2 className="section-title">تعديل بيانات الطالب</h2>
              <StateForm
                action={updateStudentAction}
                submitLabel="حفظ التعديلات"
                pendingLabel="جارٍ الحفظ..."
                className="mt-4"
              >
                <input type="hidden" name="studentId" value={student.id} />
                <div className="space-y-4">
                  <div>
                    <label className="label" htmlFor="edit-name">اسم الطالب *</label>
                    <input id="edit-name" name="name" required defaultValue={student.name} className="input" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="label" htmlFor="edit-no">رقم الطالب *</label>
                      <input id="edit-no" name="studentNo" required defaultValue={student.studentNo} className="input" dir="ltr" />
                    </div>
                    <div>
                      <label className="label" htmlFor="edit-gender">الجنس</label>
                      <select id="edit-gender" name="gender" defaultValue={student.gender} className="input">
                        <option value="M">ذكر</option>
                        <option value="F">أنثى</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="label" htmlFor="edit-class">الصف / الشعبة</label>
                    <select id="edit-class" name="classRoomId" defaultValue={student.classRoomId ?? ""} className="input">
                      <option value="">— غير مسند —</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>{c.gradeLevel.name} - {c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="edit-parent">ولي الأمر</label>
                    <select id="edit-parent" name="parentId" defaultValue={student.parentId ?? ""} className="input">
                      <option value="">— بدون ربط —</option>
                      {parents.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="label" htmlFor="edit-status">الحالة</label>
                      <select id="edit-status" name="status" defaultValue={student.status} className="input">
                        <option value="ACTIVE">نشط</option>
                        <option value="INACTIVE">غير نشط</option>
                        <option value="GRADUATED">متخرج</option>
                      </select>
                    </div>
                    <div>
                      <label className="label" htmlFor="edit-birth">تاريخ الميلاد</label>
                      <input
                        id="edit-birth"
                        name="birthDate"
                        type="date"
                        defaultValue={student.birthDate ? new Date(student.birthDate).toISOString().slice(0, 10) : ""}
                        className="input"
                        dir="ltr"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="label" htmlFor="edit-guardian">اسم ولي الأمر</label>
                    <input id="edit-guardian" name="guardianName" defaultValue={student.guardianName ?? ""} className="input" />
                  </div>
                  <div>
                    <label className="label" htmlFor="edit-phone">جوال ولي الأمر</label>
                    <input id="edit-phone" name="guardianPhone" defaultValue={student.guardianPhone ?? ""} className="input" dir="ltr" />
                  </div>
                  <div>
                    <label className="label" htmlFor="edit-address">العنوان</label>
                    <input id="edit-address" name="address" defaultValue={student.address ?? ""} className="input" />
                  </div>
                </div>
              </StateForm>
            </div>
          ) : (
            <div className="rounded-2xl bg-slate-50 p-4 text-xs font-semibold text-slate-500">
              صلاحيتك تسمح بالعرض فقط. تعديل بيانات الطلاب متاح لمدير المدرسة.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
