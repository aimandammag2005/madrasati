import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowRight,
  ReceiptText,
  Wallet,
  CalendarClock,
  CheckCircle2,
  AlertTriangle,
  CreditCard,
  History,
  User,
  GraduationCap,
  Info,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { recordPaymentAction } from "@/app/actions/fees";
import { PageHeader } from "@/components/ui/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Avatar } from "@/components/ui/Avatar";
import { ProgressBar } from "@/components/charts/ProgressBar";
import { PrintButton } from "@/components/print/PrintButton";
import { PrintHeader } from "@/components/print/PrintHeader";
import { LogoMark } from "@/components/brand/Logo";
import { StateForm } from "@/components/forms/StateForm";
import { formatDate, formatMoney, percent, classLabel } from "@/lib/utils";
import { INVOICE_STATUS, PAYMENT_METHODS } from "@/lib/constants";

export const metadata: Metadata = { title: "تفاصيل الفاتورة" };

export default async function InvoicePage({ params }: { params: { id: string } }) {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "ACCOUNTANT", "STUDENT", "PARENT");
  const schoolId = user.schoolId;

  const invoice = await prisma.invoice.findFirst({
    where: { id: params.id, schoolId },
    include: {
      fee: true,
      student: {
        include: {
          classRoom: { include: { gradeLevel: true } },
          parent: { select: { userId: true, name: true, phone: true } },
        },
      },
      payments: { orderBy: { paidAt: "desc" } },
    },
  });

  if (!invoice) notFound();

  // عزل البيانات: الطالب يرى فواتيره فقط، وولي الأمر يرى فواتير أبنائه فقط
  if (user.role === "STUDENT" && invoice.student.userId !== user.id) notFound();
  if (user.role === "PARENT" && invoice.student.parent?.userId !== user.id) notFound();

  const canManage = user.role === "SCHOOL_ADMIN" || user.role === "ACCOUNTANT";
  const now = new Date();
  const todayUTC = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const remaining = Math.max(invoice.amount - invoice.paidAmount, 0);
  const paidPercent = percent(invoice.paidAmount, invoice.amount);
  const overdue = invoice.status !== "PAID" && new Date(invoice.dueDate) < todayUTC;
  const status = INVOICE_STATUS[invoice.status] ?? INVOICE_STATUS.UNPAID;
  const invoiceNo = `INV-${invoice.id.slice(-8).toUpperCase()}`;
  const defaultAmount = Number(remaining.toFixed(2));

  const timeline = [
    { label: "إصدار الفاتورة", date: invoice.createdAt, done: true },
    { label: "تسجيل أول دفعة", date: invoice.payments[invoice.payments.length - 1]?.paidAt ?? null, done: invoice.payments.length > 0 },
    { label: "سداد كامل المبلغ", date: invoice.status === "PAID" ? invoice.payments[0]?.paidAt ?? null : null, done: invoice.status === "PAID" },
  ];

  return (
    <div className="space-y-6">
      <div className="no-print">
        <Link href="/fees" className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-brand-600">
          <ArrowRight className="h-3.5 w-3.5" />
          العودة إلى الرسوم والفواتير
        </Link>
        <PageHeader
          title="تفاصيل الفاتورة"
          subtitle={`${invoice.title} · ${invoice.student.name}`}
          actions={<PrintButton label="طباعة الفاتورة / PDF" />}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <div className="card card-pad print-area">
            <PrintHeader
              schoolName={user.schoolName}
              title="فاتورة رسوم دراسية"
              subtitle={invoice.title}
              meta={invoiceNo}
            />

            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
              <div className="flex items-center gap-3">
                <LogoMark className="h-12 w-12 print:hidden" />
                <div>
                  <p className="text-base font-black text-slate-900">{user.schoolName}</p>
                  <p className="mt-0.5 text-xs text-slate-400">نظام مدرستي الذكية — الفواتير والرسوم</p>
                </div>
              </div>
              <div className="text-left">
                <p className="text-[11px] font-bold text-slate-400">رقم الفاتورة</p>
                <p className="text-sm font-black tracking-wide text-slate-800" dir="ltr">{invoiceNo}</p>
                <span className={`badge mt-2 ${status.classes}`}>{status.label}</span>
              </div>
            </div>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div>
                <p className="mb-2 text-[11px] font-bold text-slate-400">بيانات الطالب</p>
                <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3.5">
                  <Avatar name={invoice.student.name} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-slate-800">{invoice.student.name}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{classLabel(invoice.student.classRoom)}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400" dir="ltr">رقم الطالب: {invoice.student.studentNo}</p>
                  </div>
                </div>
              </div>
              <div>
                <p className="mb-2 text-[11px] font-bold text-slate-400">تفاصيل الفاتورة</p>
                <dl className="space-y-2 rounded-xl bg-slate-50 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="font-semibold text-slate-500">البند</dt>
                    <dd className="font-bold text-slate-800">{invoice.title}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="font-semibold text-slate-500">تاريخ الإصدار</dt>
                    <dd className="font-bold text-slate-800">{formatDate(invoice.createdAt)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="font-semibold text-slate-500">تاريخ الاستحقاق</dt>
                    <dd className={`font-bold ${overdue ? "text-rose-600" : "text-slate-800"}`}>{formatDate(invoice.dueDate)}</dd>
                  </div>
                </dl>
                {invoice.fee?.description && <p className="mt-2 text-[11px] leading-relaxed text-slate-400">{invoice.fee.description}</p>}
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-100 bg-white p-4 text-center">
                <p className="text-[11px] font-bold text-slate-400">إجمالي الفاتورة</p>
                <p className="mt-1.5 text-xl font-black text-slate-900">{formatMoney(invoice.amount)}</p>
              </div>
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4 text-center">
                <p className="text-[11px] font-bold text-emerald-600">المبلغ المسدّد</p>
                <p className="mt-1.5 text-xl font-black text-emerald-700">{formatMoney(invoice.paidAmount)}</p>
              </div>
              <div className={`rounded-xl border p-4 text-center ${remaining > 0 ? "border-amber-100 bg-amber-50/60" : "border-slate-100 bg-slate-50"}`}>
                <p className={`text-[11px] font-bold ${remaining > 0 ? "text-amber-700" : "text-slate-500"}`}>المبلغ المتبقي</p>
                <p className={`mt-1.5 text-xl font-black ${remaining > 0 ? "text-amber-800" : "text-slate-500"}`}>{formatMoney(remaining)}</p>
              </div>
            </div>

            <div className="mt-5">
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold">
                <span className="text-slate-500">نسبة السداد</span>
                <span className={paidPercent >= 100 ? "text-emerald-600" : "text-brand-700"}>{paidPercent}%</span>
              </div>
              <ProgressBar value={paidPercent} color={paidPercent >= 100 ? "bg-emerald-500" : "bg-brand-500"} />
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-[10px] text-slate-400">
              <span>هذه الفاتورة صادرة إلكترونياً من نظام {user.schoolName} عبر منصة مدرستي الذكية.</span>
              <span dir="ltr">{invoiceNo}</span>
            </div>
          </div>

          <div className="card overflow-hidden no-print">
            <div className="flex items-center gap-2.5 px-5 pt-5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                <History className="h-4 w-4" />
              </span>
              <div>
                <h2 className="section-title">سجل المدفوعات</h2>
                <p className="muted mt-0.5">{invoice.payments.length} دفعة مسجلة على هذه الفاتورة</p>
              </div>
            </div>
            <div className="table-scroll mt-4">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>تاريخ الدفع</th>
                    <th>المبلغ</th>
                    <th>طريقة الدفع</th>
                    <th>المرجع</th>
                    <th>سجّلها</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.payments.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-xs text-slate-400">
                        لم تُسجل أي دفعات على هذه الفاتورة بعد.
                      </td>
                    </tr>
                  )}
                  {invoice.payments.map((p, idx) => (
                    <tr key={p.id}>
                      <td className="text-xs text-slate-400">{idx + 1}</td>
                      <td className="text-xs font-semibold text-slate-600">{formatDate(p.paidAt)}</td>
                      <td className="text-xs font-extrabold text-emerald-600">{formatMoney(p.amount)}</td>
                      <td>
                        <span className="badge bg-sky-50 text-sky-700">
                          <CreditCard className="h-3 w-3" />
                          {PAYMENT_METHODS[p.method] ?? p.method}
                        </span>
                      </td>
                      <td className="text-xs text-slate-500" dir="ltr">{p.reference ?? "—"}</td>
                      <td className="text-xs text-slate-500">{p.recordedByName ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="space-y-5 no-print">
          {canManage && remaining > 0 && (
            <div className="card card-pad">
              <div className="mb-4 flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Wallet className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="section-title">تسجيل دفعة</h2>
                  <p className="muted mt-0.5">المتبقي على الفاتورة {formatMoney(remaining)}</p>
                </div>
              </div>
              <StateForm action={recordPaymentAction} submitLabel="تسجيل الدفعة" pendingLabel="جارٍ تسجيل الدفعة..." buttonClassName="btn-primary w-full">
                <input type="hidden" name="invoiceId" value={invoice.id} />
                <div className="space-y-3.5">
                  <div>
                    <label className="label" htmlFor="pay-amount">المبلغ (ر.س) *</label>
                    <input
                      id="pay-amount"
                      name="amount"
                      type="number"
                      min="0.01"
                      max={remaining}
                      step="0.01"
                      required
                      defaultValue={defaultAmount}
                      className="input !text-lg !font-extrabold"
                      dir="ltr"
                    />
                    <p className="hint">القيمة الافتراضية هي كامل المبلغ المتبقي. يمكن إدخال دفعة جزئية أقل.</p>
                  </div>
                  <div>
                    <label className="label" htmlFor="pay-method">طريقة الدفع *</label>
                    <select id="pay-method" name="method" required className="input" defaultValue="CASH">
                      {Object.entries(PAYMENT_METHODS).map(([code, label]) => (
                        <option key={code} value={code}>{label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="pay-ref">رقم المرجع / الإيصال</label>
                    <input id="pay-ref" name="reference" className="input" placeholder="مثال: RCP-2045 أو رقم الحوالة" dir="ltr" />
                  </div>
                  <p className="rounded-xl bg-slate-50 px-3.5 py-3 text-[11px] leading-relaxed text-slate-500">
                    عند تسجيل الدفعة: تتحدث حالة الفاتورة تلقائياً (جزئية / مدفوعة)، ويُسجل الإجراء في سجل العمليات، ويُرسل إشعار لولي الأمر.
                  </p>
                </div>
              </StateForm>
            </div>
          )}

          {remaining <= 0 && (
            <div className="card card-pad">
              <div className="rounded-xl bg-emerald-50 px-4 py-5 text-center ring-1 ring-emerald-100">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
                <p className="mt-2 text-sm font-extrabold text-emerald-800">الفاتورة مسددة بالكامل</p>
                <p className="mt-1 text-[11px] text-emerald-600">تم سداد {formatMoney(invoice.amount)} — شكراً لكم</p>
              </div>
            </div>
          )}

          {!canManage && remaining > 0 && (
            <Alert tone="info">
              <p className="text-xs leading-relaxed">
                لسداد هذه الفاتورة يرجى التواصل مع المحاسب المدرسي أو إدارة المدرسة. تُحدَّث حالة الفاتورة تلقائياً فور تسجيل الدفعة.
              </p>
            </Alert>
          )}

          {overdue && remaining > 0 && (
            <div className="flex items-start gap-2.5 rounded-2xl bg-rose-50 px-4 py-3.5 text-[11px] font-semibold leading-relaxed text-rose-700 ring-1 ring-rose-100">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              تجاوزت هذه الفاتورة تاريخ الاستحقاق ({formatDate(invoice.dueDate)}) بمبلغ متبقٍ {formatMoney(remaining)}. يُنصح بالمتابعة والسداد لتجنب الإيقاف.
            </div>
          )}

          <div className="card card-pad">
            <h2 className="section-title">مسار الفاتورة</h2>
            <div className="mt-4 space-y-0">
              {timeline.map((step, i) => (
                <div key={step.label} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${step.done ? "bg-brand-500 text-white" : "bg-slate-100 text-slate-400"}`}>
                      {step.done ? <CheckCircle2 className="h-4 w-4" /> : <span className="text-[10px] font-black">{i + 1}</span>}
                    </span>
                    {i < timeline.length - 1 && <span className={`h-9 w-0.5 ${step.done ? "bg-brand-200" : "bg-slate-100"}`} />}
                  </div>
                  <div className="pb-5">
                    <p className={`text-xs font-extrabold ${step.done ? "text-slate-800" : "text-slate-400"}`}>{step.label}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">{step.date ? formatDate(step.date) : "بانتظار الإجراء"}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card card-pad">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                <User className="h-4 w-4" />
              </span>
              <div className="min-w-0 text-xs">
                <p className="font-extrabold text-slate-700">معلومات إضافية</p>
                <p className="mt-1 flex items-center gap-1.5 text-slate-500">
                  <GraduationCap className="h-3.5 w-3.5 text-slate-400" />
                  {classLabel(invoice.student.classRoom)}
                </p>
                {invoice.student.parent?.name && (
                  <p className="mt-1 text-slate-500">ولي الأمر: {invoice.student.parent.name}</p>
                )}
                {invoice.student.parent?.phone && (
                  <p className="mt-0.5 text-slate-500" dir="ltr">{invoice.student.parent.phone}</p>
                )}
                {invoice.fee?.name && (
                  <p className="mt-1 flex items-center gap-1.5 text-slate-500">
                    <ReceiptText className="h-3.5 w-3.5 text-slate-400" />
                    {invoice.fee.name}
                  </p>
                )}
                <p className="mt-1 flex items-center gap-1.5 text-slate-500">
                  <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
                  الاستحقاق: {formatDate(invoice.dueDate)}
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[10px] leading-relaxed text-slate-400">
              <Info className="mt-0.5 h-3 w-3 shrink-0" />
              رقم الفاتورة المرجعي: <span dir="ltr" className="font-bold">{invoiceNo}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
