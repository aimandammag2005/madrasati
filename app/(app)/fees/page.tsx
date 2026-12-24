import Link from "next/link";
import type { Metadata } from "next";
import {
  Wallet,
  ReceiptText,
  TrendingUp,
  AlertTriangle,
  Plus,
  FilePlus2,
  Trash2,
  Search,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Download,
  Users,
  Info,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { createFeeAction, deleteFeeAction, generateInvoicesAction } from "@/app/actions/fees";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { Alert } from "@/components/ui/Alert";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { StateForm } from "@/components/forms/StateForm";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { formatDate, formatMoney, percent, classLabel } from "@/lib/utils";
import { INVOICE_STATUS } from "@/lib/constants";

export const metadata: Metadata = { title: "الرسوم والفواتير" };

function localDateISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default async function FeesPage({
  searchParams,
}: {
  searchParams: { status?: string; q?: string; childId?: string };
}) {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "ACCOUNTANT", "STUDENT", "PARENT");
  const schoolId = user.schoolId;
  const now = new Date();
  const todayUTC = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const canManage = user.role === "SCHOOL_ADMIN" || user.role === "ACCOUNTANT";

  // ───────────────────────── الطالب ─────────────────────────
  if (user.role === "STUDENT") {
    const student = await prisma.student.findUnique({ where: { userId: user.id } });
    const invoices = student
      ? await prisma.invoice.findMany({
          where: { schoolId, studentId: student.id },
          orderBy: { dueDate: "desc" },
          include: { payments: { orderBy: { paidAt: "desc" } } },
        })
      : [];
    const total = invoices.reduce((s, i) => s + i.amount, 0);
    const paid = invoices.reduce((s, i) => s + i.paidAmount, 0);
    const outstanding = total - paid;
    const overdue = invoices.filter((i) => i.status !== "PAID" && new Date(i.dueDate) < todayUTC).length;

    return (
      <div className="space-y-6">
        <PageHeader title="رسومي" subtitle={`${student?.name ?? user.name} · الفواتير والمدفوعات الدراسية`} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard title="إجمالي الرسوم" value={formatMoney(total)} hint={`${invoices.length} فاتورة`} icon={<ReceiptText className="h-5 w-5" />} tone="brand" />
          <StatCard title="المسدّد" value={formatMoney(paid)} hint={`${percent(paid, total)}% من الإجمالي`} icon={<TrendingUp className="h-5 w-5" />} tone="sky" />
          <StatCard title="المتبقي" value={formatMoney(outstanding)} hint={outstanding > 0 ? "مطلوب سداده لولي الأمر" : "لا توجد مستحقات"} icon={<Wallet className="h-5 w-5" />} tone={outstanding > 0 ? "amber" : "brand"} />
          <StatCard title="فواتير متأخرة" value={overdue.toLocaleString("en-US")} hint="تجاوزت تاريخ الاستحقاق" icon={<AlertTriangle className="h-5 w-5" />} tone={overdue > 0 ? "rose" : "violet"} />
        </div>
        <Alert tone="info">
          <p className="text-xs leading-relaxed">
            يتم سداد الرسوم عبر المحاسب أو إدارة المدرسة (نقداً، تحويل بنكي، شبكة، أو STC Pay). بعد تسجيل الدفعة تظهر هنا فوراً مع إشعار لولي الأمر.
          </p>
        </Alert>
        <InvoiceTable invoices={invoices} todayUTC={todayUTC} showStudent={false} canManage={false} />
      </div>
    );
  }

  // ───────────────────────── ولي الأمر ─────────────────────────
  if (user.role === "PARENT") {
    const parent = await prisma.parent.findUnique({
      where: { userId: user.id },
      include: { students: { orderBy: { name: "asc" } } },
    });
    const childIds = parent?.students.map((s) => s.id) ?? [];
    const invoices = await prisma.invoice.findMany({
      where: {
        schoolId,
        studentId: { in: searchParams.childId && childIds.includes(searchParams.childId) ? [searchParams.childId] : childIds },
      },
      orderBy: [{ dueDate: "desc" }],
      include: { student: { include: { classRoom: { include: { gradeLevel: true } } } } },
    });
    const total = invoices.reduce((s, i) => s + i.amount, 0);
    const paid = invoices.reduce((s, i) => s + i.paidAmount, 0);
    const outstanding = total - paid;
    const overdue = invoices.filter((i) => i.status !== "PAID" && new Date(i.dueDate) < todayUTC).length;

    return (
      <div className="space-y-6">
        <PageHeader title="الرسوم والفواتير" subtitle={`رسوم أبنائك الدراسية · ${user.schoolName}`} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard title="إجمالي الرسوم" value={formatMoney(total)} hint={`${invoices.length} فاتورة`} icon={<ReceiptText className="h-5 w-5" />} tone="brand" />
          <StatCard title="المسدّد" value={formatMoney(paid)} hint={`${percent(paid, total)}% من الإجمالي`} icon={<TrendingUp className="h-5 w-5" />} tone="sky" />
          <StatCard title="المتبقي" value={formatMoney(outstanding)} hint={outstanding > 0 ? "يرجى السداد قبل الاستحقاق" : "جميع الرسوم مسددة"} icon={<Wallet className="h-5 w-5" />} tone={outstanding > 0 ? "amber" : "brand"} />
          <StatCard title="فواتير متأخرة" value={overdue.toLocaleString("en-US")} hint="تجاوزت تاريخ الاستحقاق" icon={<AlertTriangle className="h-5 w-5" />} tone={overdue > 0 ? "rose" : "violet"} />
        </div>

        {outstanding > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-50 px-5 py-4 ring-1 ring-amber-100">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p className="text-xs font-semibold leading-relaxed text-amber-800">
                لديكم مستحقات بقيمة <strong>{formatMoney(outstanding)}</strong>. يمكن السداد لدى المحاسب المدرسي أو عبر التحويل البنكي، وسيتم تحديث حالة الفواتير فوراً.
              </p>
            </div>
            <Link href="/notifications" className="btn-secondary btn-sm shrink-0">الإشعارات</Link>
          </div>
        )}

        {parent && parent.students.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-500">عرض فواتير:</span>
            <Link href="/fees" className={`badge ${!searchParams.childId ? "bg-brand-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
              جميع الأبناء
            </Link>
            {parent.students.map((c) => (
              <Link key={c.id} href={`/fees?childId=${c.id}`} className={`badge ${searchParams.childId === c.id ? "bg-brand-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
                {c.name}
              </Link>
            ))}
          </div>
        )}

        <InvoiceTable invoices={invoices} todayUTC={todayUTC} showStudent canManage={false} />
      </div>
    );
  }

  // ───────────────────────── المحاسب / مدير المدرسة ─────────────────────────
  const status = searchParams.status ?? "";
  const q = (searchParams.q ?? "").trim();

  const [fees, classes, allInvoices, filteredInvoices] = await Promise.all([
    prisma.fee.findMany({
      where: { schoolId },
      orderBy: { dueDate: "desc" },
      include: { classRoom: { include: { gradeLevel: true } }, _count: { select: { invoices: true } } },
    }),
    prisma.classRoom.findMany({
      where: { schoolId },
      orderBy: [{ gradeLevel: { order: "asc" } }, { name: "asc" }],
      include: { gradeLevel: true },
    }),
    prisma.invoice.findMany({ where: { schoolId }, select: { amount: true, paidAmount: true, status: true, dueDate: true } }),
    prisma.invoice.findMany({
      where: {
        schoolId,
        ...(status ? { status } : {}),
        ...(q
          ? {
              OR: [
                { title: { contains: q } },
                { student: { name: { contains: q } } },
                { student: { studentNo: { contains: q } } },
              ],
            }
          : {}),
      },
      orderBy: [{ dueDate: "desc" }],
      include: { student: { include: { classRoom: { include: { gradeLevel: true } } } } },
      take: 200,
    }),
  ]);

  const totalInvoiced = allInvoices.reduce((s, i) => s + i.amount, 0);
  const totalPaid = allInvoices.reduce((s, i) => s + i.paidAmount, 0);
  const outstanding = totalInvoiced - totalPaid;
  const overdueCount = allInvoices.filter((i) => i.status !== "PAID" && new Date(i.dueDate) < todayUTC).length;
  const collectionRate = percent(totalPaid, totalInvoiced);
  const activeStudentsCount = await prisma.student.count({ where: { schoolId, status: "ACTIVE" } });

  return (
    <div className="space-y-6">
      <PageHeader
        title="الرسوم والفواتير"
        subtitle="إدارة الرسوم الدراسية، إصدار الفواتير للطلاب، وتسجيل المدفوعات"
        actions={
          <a href="/api/export?type=fees" className="btn-secondary">
            <Download className="h-4 w-4" />
            تصدير Excel
          </a>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="إجمالي الفواتير" value={formatMoney(totalInvoiced)} hint={`${allInvoices.length} فاتورة صادرة`} icon={<ReceiptText className="h-5 w-5" />} tone="brand" />
        <StatCard title="المحصّل" value={formatMoney(totalPaid)} hint={`نسبة التحصيل ${collectionRate}%`} icon={<TrendingUp className="h-5 w-5" />} tone="sky" />
        <StatCard title="المتبقي" value={formatMoney(outstanding)} hint={`${allInvoices.filter((i) => i.status !== "PAID").length} فاتورة غير مسددة`} icon={<Wallet className="h-5 w-5" />} tone="amber" />
        <StatCard title="متأخرة عن السداد" value={overdueCount.toLocaleString("en-US")} hint="تجاوزت تاريخ الاستحقاق" icon={<AlertTriangle className="h-5 w-5" />} tone={overdueCount > 0 ? "rose" : "violet"} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <div className="card card-pad">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="section-title">الرسوم المعتمدة</h2>
                <p className="muted mt-0.5">{fees.length} رسماً دراسياً</p>
              </div>
              <span className="badge bg-slate-100 text-slate-600">{activeStudentsCount} طالب نشط</span>
            </div>
            {fees.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-400">
                لم تُضف رسوماً دراسية بعد. أضف أول رسم من النموذج المجاور ثم أصدر الفواتير للطلاب.
              </p>
            ) : (
              <div className="space-y-3">
                {fees.map((fee) => (
                  <div key={fee.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-100">
                      <ReceiptText className="h-4.5 w-4.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-extrabold text-slate-800">{fee.name}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        استحقاق {formatDate(fee.dueDate)} · {fee.classRoom ? classLabel(fee.classRoom) : "جميع الفصول"} · {fee._count.invoices} فاتورة
                      </p>
                      {fee.description && <p className="mt-1 text-[11px] text-slate-500">{fee.description}</p>}
                    </div>
                    <div className="text-left">
                      <p className="text-sm font-black text-slate-800">{formatMoney(fee.amount)}</p>
                      <p className="text-[10px] font-semibold text-slate-400">لكل طالب</p>
                    </div>
                    <form action={deleteFeeAction}>
                      <input type="hidden" name="feeId" value={fee.id} />
                      <ConfirmSubmit
                        message={fee._count.invoices > 0 ? `لا يمكن حذف «${fee.name}» لوجود ${fee._count.invoices} فاتورة صادرة منه.` : `سيتم حذف الرسم «${fee.name}». هل أنت متأكد؟`}
                        className="!p-2 text-slate-400 hover:!bg-rose-50 hover:!text-rose-600"
                        title={fee._count.invoices > 0 ? "لا يمكن الحذف لوجود فواتير" : "حذف الرسم"}
                      >
                        <Trash2 className="h-4 w-4" />
                      </ConfirmSubmit>
                    </form>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card overflow-hidden">
            <div className="border-b border-slate-100 p-4 sm:p-5">
              <div className="mb-4">
                <h2 className="section-title">الفواتير الصادرة</h2>
                <p className="muted mt-0.5">متابعة السداد والتأخر في الرسوم</p>
              </div>
              <form method="GET" className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input type="search" name="q" defaultValue={q} placeholder="ابحث باسم الطالب أو رقمه أو الفاتورة..." className="input pr-10" />
                </div>
                <select name="status" defaultValue={status} className="input sm:w-44">
                  <option value="">جميع الحالات</option>
                  <option value="PAID">مدفوعة</option>
                  <option value="PARTIAL">مدفوعة جزئياً</option>
                  <option value="UNPAID">غير مدفوعة</option>
                </select>
                <button type="submit" className="btn-primary shrink-0">
                  <Search className="h-4 w-4" />
                  بحث
                </button>
                {(q || status) && <Link href="/fees" className="btn-ghost shrink-0">مسح</Link>}
              </form>
            </div>
            <InvoiceTable invoices={filteredInvoices} todayUTC={todayUTC} showStudent canManage />
          </div>
        </div>

        <div className="space-y-5">
          <div className="card card-pad">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <Plus className="h-5 w-5" />
              </span>
              <div>
                <h2 className="section-title">إضافة رسم جديد</h2>
                <p className="muted mt-0.5">تعريف بند رسوم دراسية</p>
              </div>
            </div>
            <StateForm action={createFeeAction} submitLabel="إضافة الرسم" pendingLabel="جارٍ الإضافة...">
              <div className="space-y-3.5">
                <div>
                  <label className="label" htmlFor="fee-name">اسم الرسم *</label>
                  <input id="fee-name" name="name" required className="input" placeholder="مثال: الرسوم الدراسية — الفصل الثالث" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label" htmlFor="fee-amount">المبلغ (ر.س) *</label>
                    <input id="fee-amount" name="amount" type="number" required min={1} step="0.01" className="input" placeholder="5000" dir="ltr" />
                  </div>
                  <div>
                    <label className="label" htmlFor="fee-due">تاريخ الاستحقاق *</label>
                    <input id="fee-due" name="dueDate" type="date" required defaultValue={localDateISO(14)} className="input" dir="ltr" />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="fee-class">الفصل المستهدف</label>
                  <select id="fee-class" name="classRoomId" className="input" defaultValue="">
                    <option value="">جميع الفصول</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{classLabel(c)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="fee-desc">الوصف</label>
                  <input id="fee-desc" name="description" className="input" placeholder="وصف مختصر يظهر في الفاتورة (اختياري)" />
                </div>
              </div>
            </StateForm>
          </div>

          <div className="card card-pad">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                <FilePlus2 className="h-5 w-5" />
              </span>
              <div>
                <h2 className="section-title">إصدار الفواتير</h2>
                <p className="muted mt-0.5">إنشاء فواتير تلقائية للطلاب النشطين</p>
              </div>
            </div>
            <StateForm action={generateInvoicesAction} submitLabel="إصدار الفواتير" pendingLabel="جارٍ إصدار الفواتير...">
              <div className="space-y-3.5">
                <div>
                  <label className="label" htmlFor="gen-fee">الرسم الدراسي *</label>
                  <select id="gen-fee" name="feeId" required className="input" defaultValue="">
                    <option value="" disabled>اختر الرسم...</option>
                    {fees.map((f) => (
                      <option key={f.id} value={f.id}>{f.name} — {formatMoney(f.amount)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="gen-class">الفصل (اختياري)</label>
                  <select id="gen-class" name="classRoomId" className="input" defaultValue="">
                    <option value="">جميع الفصول (كل الطلاب النشطين)</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{classLabel(c)}</option>
                    ))}
                  </select>
                </div>
                <p className="hint">
                  ينشئ النظام فاتورة لكل طالب نشط في النطاق المحدد، يتخطى الطلاب الذين لديهم فاتورة سابقة لنفس الرسم، ويرسل إشعاراً لأولياء أمورهم.
                </p>
              </div>
            </StateForm>
          </div>

          <div className="card card-pad">
            <h2 className="section-title">نسبة التحصيل</h2>
            <div className="mt-4 flex items-center gap-4">
              <div
                className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full"
                style={{ background: `conic-gradient(#10b981 0 ${collectionRate}%, #f1f5f9 ${collectionRate}% 100%)` }}
              >
                <div className="flex h-[70px] w-[70px] flex-col items-center justify-center rounded-full bg-white">
                  <span className="text-lg font-black text-slate-900">{collectionRate}%</span>
                  <span className="text-[9px] font-semibold text-slate-400">محصّل</span>
                </div>
              </div>
              <div className="min-w-0 flex-1 space-y-2 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-400">المحصّل</span>
                  <span className="font-extrabold text-emerald-600">{formatMoney(totalPaid)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-400">المتبقي</span>
                  <span className="font-extrabold text-rose-600">{formatMoney(outstanding)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-400">الإجمالي</span>
                  <span className="font-extrabold text-slate-700">{formatMoney(totalInvoiced)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

type InvoiceRow = {
  id: string;
  title: string;
  amount: number;
  paidAmount: number;
  status: string;
  dueDate: Date;
  student?: {
    name: string;
    studentNo: string;
    classRoom: { name: string; gradeLevel: { name: string } } | null;
  };
};

function InvoiceTable({
  invoices,
  todayUTC,
  showStudent,
  canManage,
}: {
  invoices: InvoiceRow[];
  todayUTC: Date;
  showStudent: boolean;
  canManage: boolean;
}) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>الفاتورة</th>
            {showStudent && <th>الطالب</th>}
            <th>الاستحقاق</th>
            <th>المبلغ</th>
            <th>المسدّد</th>
            <th>المتبقي</th>
            <th>الحالة</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {invoices.length === 0 && (
            <tr>
              <td colSpan={showStudent ? 8 : 7} className="py-10 text-center">
                <CheckCircle2 className="mx-auto h-7 w-7 text-slate-200" />
                <p className="mt-2 text-xs font-bold text-slate-400">لا توجد فواتير لعرضها.</p>
              </td>
            </tr>
          )}
          {invoices.map((inv) => {
            const st = INVOICE_STATUS[inv.status] ?? INVOICE_STATUS.UNPAID;
            const remaining = inv.amount - inv.paidAmount;
            const overdue = inv.status !== "PAID" && new Date(inv.dueDate) < todayUTC;
            return (
              <tr key={inv.id}>
                <td className="text-xs font-bold text-slate-700">{inv.title}</td>
                {showStudent && (
                  <td>
                    {inv.student ? (
                      <div className="flex items-center gap-2.5">
                        <Avatar name={inv.student.name} size="xs" />
                        <div>
                          <p className="text-xs font-bold text-slate-700">{inv.student.name}</p>
                          <p className="text-[10px] text-slate-400">
                            {inv.student.classRoom ? `${inv.student.classRoom.gradeLevel.name} - ${inv.student.classRoom.name}` : inv.student.studentNo}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                )}
                <td>
                  <span className={`inline-flex items-center gap-1 text-xs font-semibold ${overdue ? "text-rose-600" : "text-slate-500"}`}>
                    <CalendarClock className="h-3.5 w-3.5" />
                    {formatDate(inv.dueDate)}
                    {overdue && <span className="badge bg-rose-50 text-rose-700">متأخرة</span>}
                  </span>
                </td>
                <td className="text-xs font-extrabold text-slate-800">{formatMoney(inv.amount)}</td>
                <td className="text-xs font-semibold text-emerald-600">{formatMoney(inv.paidAmount)}</td>
                <td className="text-xs font-extrabold text-slate-700">{remaining > 0 ? formatMoney(remaining) : "—"}</td>
                <td>
                  <span className={`badge ${st.classes}`}>{st.label}</span>
                </td>
                <td>
                  <Link href={`/invoices/${inv.id}`} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold text-brand-600 hover:bg-brand-50">
                    {canManage && remaining > 0 ? "تسجيل دفعة" : "عرض الفاتورة"}
                    <ArrowLeft className="h-3 w-3" />
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
