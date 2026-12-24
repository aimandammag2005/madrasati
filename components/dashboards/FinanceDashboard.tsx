import Link from "next/link";
import {
  Wallet,
  ReceiptText,
  TrendingDown,
  TrendingUp,
  AlertTriangle,
  ArrowLeft,
  Plus,
  FileBarChart,
  CalendarClock,
  CheckCircle2,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { GroupedBarChart } from "@/components/charts/GroupedBarChart";
import { ProgressBar } from "@/components/charts/ProgressBar";
import { Avatar } from "@/components/ui/Avatar";
import { formatDate, formatMoney, percent, compactNumber } from "@/lib/utils";
import { INVOICE_STATUS, PAYMENT_METHODS } from "@/lib/constants";

const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

export async function FinanceDashboard({ user }: { user: SessionUser }) {
  const schoolId = user.schoolId!;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const firstMonth = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const [invoiceAgg, overdueCount, monthPaymentsAgg, monthExpensesAgg, overdueInvoices, recentPayments, paymentsByMonth, expensesByMonth] =
    await Promise.all([
      prisma.invoice.aggregate({ where: { schoolId }, _sum: { amount: true, paidAmount: true } }),
      prisma.invoice.count({ where: { schoolId, status: { not: "PAID" }, dueDate: { lt: today } } }),
      prisma.payment.aggregate({ where: { schoolId, paidAt: { gte: monthStart } }, _sum: { amount: true } }),
      prisma.expense.aggregate({ where: { schoolId, date: { gte: monthStart } }, _sum: { amount: true } }),
      prisma.invoice.findMany({
        where: { schoolId, status: { not: "PAID" }, dueDate: { lt: today } },
        orderBy: { dueDate: "asc" },
        take: 6,
        include: { student: { include: { classRoom: { include: { gradeLevel: true } } } } },
      }),
      prisma.payment.findMany({
        where: { schoolId },
        orderBy: { paidAt: "desc" },
        take: 5,
        include: { invoice: { include: { student: { select: { name: true } } } } },
      }),
      prisma.payment.findMany({ where: { schoolId, paidAt: { gte: firstMonth } }, select: { paidAt: true, amount: true } }),
      prisma.expense.findMany({ where: { schoolId, date: { gte: firstMonth } }, select: { date: true, amount: true } }),
    ]);

  const totalAmount = invoiceAgg._sum.amount ?? 0;
  const paidAmount = invoiceAgg._sum.paidAmount ?? 0;
  const outstanding = totalAmount - paidAmount;
  const collectionRate = percent(paidAmount, totalAmount);
  const monthCollected = monthPaymentsAgg._sum.amount ?? 0;
  const monthExpenses = monthExpensesAgg._sum.amount ?? 0;

  const monthly = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const collections = paymentsByMonth
      .filter((p) => p.paidAt.getFullYear() === d.getFullYear() && p.paidAt.getMonth() === d.getMonth())
      .reduce((s, p) => s + p.amount, 0);
    const expenses = expensesByMonth
      .filter((e) => e.date.getFullYear() === d.getFullYear() && e.date.getMonth() === d.getMonth())
      .reduce((s, e) => s + e.amount, 0);
    return { label: MONTHS[d.getMonth()], a: collections, b: expenses };
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="لوحة المحاسب"
        subtitle={`${user.schoolName} · المتابعة المالية والفواتير`}
        actions={
          <>
            <Link href="/expenses" className="btn-secondary">
              <Plus className="h-4 w-4" />
              مصروف جديد
            </Link>
            <Link href="/fees" className="btn-primary">
              <ReceiptText className="h-4 w-4" />
              الفواتير والمدفوعات
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="إجمالي المحصّل"
          value={formatMoney(paidAmount)}
          hint={`${collectionRate}% من إجمالي الفواتير`}
          icon={<Wallet className="h-5 w-5" />}
          tone="brand"
          trend={{ value: `${compactNumber(paidAmount)} ر.س محصلة` }}
        />
        <StatCard
          title="المستحقات المتأخرة"
          value={formatMoney(outstanding)}
          hint={`${overdueCount} فاتورة متأخرة عن السداد`}
          icon={<AlertTriangle className="h-5 w-5" />}
          tone={overdueCount > 0 ? "rose" : "amber"}
        />
        <StatCard
          title="تحصيل الشهر"
          value={formatMoney(monthCollected)}
          hint={`${MONTHS[now.getMonth()]} ${now.getFullYear()}`}
          icon={<TrendingUp className="h-5 w-5" />}
          tone="sky"
        />
        <StatCard
          title="مصروفات الشهر"
          value={formatMoney(monthExpenses)}
          hint={`صافي الشهر: ${formatMoney(monthCollected - monthExpenses)}`}
          icon={<TrendingDown className="h-5 w-5" />}
          tone="violet"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card card-pad xl:col-span-2">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="section-title">المحصّل مقابل المصروفات</h2>
              <p className="muted mt-0.5">آخر 6 أشهر</p>
            </div>
            <Link href="/reports?type=fees" className="btn-secondary btn-sm">
              <FileBarChart className="h-3.5 w-3.5" />
              تقرير مالي
            </Link>
          </div>
          <GroupedBarChart
            data={monthly}
            height={200}
            seriesA={{ label: "المحصّل", color: "bg-brand-500" }}
            seriesB={{ label: "المصروفات", color: "bg-rose-400" }}
          />
        </div>

        <div className="card card-pad">
          <h2 className="section-title">نسبة التحصيل</h2>
          <p className="muted mt-0.5">من إجمالي الفواتير الصادرة</p>
          <div className="mt-7 flex items-center gap-5">
            <div
              className="relative flex h-32 w-32 shrink-0 items-center justify-center rounded-full"
              style={{ background: `conic-gradient(#10b981 0 ${collectionRate}%, #f1f5f9 ${collectionRate}% 100%)` }}
            >
              <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full bg-white">
                <span className="text-2xl font-black text-slate-900">{collectionRate}%</span>
                <span className="text-[10px] font-semibold text-slate-400">نسبة التحصيل</span>
              </div>
            </div>
            <div className="min-w-0 flex-1 space-y-3 text-xs">
              <div>
                <p className="font-semibold text-slate-400">إجمالي الفواتير</p>
                <p className="mt-0.5 font-extrabold text-slate-800">{formatMoney(totalAmount)}</p>
              </div>
              <div>
                <p className="font-semibold text-slate-400">المحصّل</p>
                <p className="mt-0.5 font-extrabold text-emerald-600">{formatMoney(paidAmount)}</p>
              </div>
              <div>
                <p className="font-semibold text-slate-400">المتبقي</p>
                <p className="mt-0.5 font-extrabold text-rose-600">{formatMoney(outstanding)}</p>
              </div>
            </div>
          </div>
          <div className="mt-6">
            <ProgressBar value={collectionRate} />
          </div>
          {overdueCount > 0 && (
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-3 text-[11px] font-semibold leading-relaxed text-rose-700">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {overdueCount} فاتورة تجاوزت تاريخ الاستحقاق — راجع الجدول أدناه وأرسل تذكيراً لأولياء الأمور.
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card overflow-hidden xl:col-span-2">
          <div className="flex items-center justify-between px-5 pt-5">
            <div>
              <h2 className="section-title">فواتير متأخرة</h2>
              <p className="muted mt-0.5">تحتاج متابعة وتحصيلاً</p>
            </div>
            <Link href="/fees" className="text-[11px] font-bold text-brand-600 hover:underline">كل الفواتير</Link>
          </div>
          <div className="table-scroll mt-4">
            <table className="data-table">
              <thead>
                <tr>
                  <th>الطالب</th>
                  <th>الفاتورة</th>
                  <th>الاستحقاق</th>
                  <th>المتبقي</th>
                  <th>الحالة</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {overdueInvoices.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center">
                      <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-400" />
                      <p className="mt-2 text-xs font-bold text-slate-500">لا توجد فواتير متأخرة</p>
                    </td>
                  </tr>
                )}
                {overdueInvoices.map((inv) => {
                  const status = INVOICE_STATUS[inv.status] ?? INVOICE_STATUS.UNPAID;
                  return (
                    <tr key={inv.id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <Avatar name={inv.student.name} size="xs" />
                          <div>
                            <p className="text-xs font-bold text-slate-700">{inv.student.name}</p>
                            <p className="text-[10px] text-slate-400">
                              {inv.student.classRoom ? `${inv.student.classRoom.gradeLevel.name} - ${inv.student.classRoom.name}` : "—"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="text-xs text-slate-500">{inv.title}</td>
                      <td className="text-xs font-semibold text-rose-600">{formatDate(inv.dueDate)}</td>
                      <td className="text-xs font-extrabold text-slate-800">{formatMoney(inv.amount - inv.paidAmount)}</td>
                      <td>
                        <span className={`badge ${status.classes}`}>{status.label}</span>
                      </td>
                      <td>
                        <Link href={`/invoices/${inv.id}`} className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-600 hover:underline">
                          تسجيل دفعة
                          <ArrowLeft className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-5">
          <div className="card card-pad">
            <h2 className="section-title">أحدث المدفوعات</h2>
            <div className="mt-4 space-y-3.5">
              {recentPayments.length === 0 && <p className="muted">لا توجد مدفوعات مسجلة.</p>}
              {recentPayments.map((p) => (
                <div key={p.id} className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                    <Wallet className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-slate-700">{p.invoice.student.name}</p>
                    <p className="text-[10px] text-slate-400">
                      {formatDate(p.paidAt)} · {PAYMENT_METHODS[p.method] ?? p.method}
                    </p>
                  </div>
                  <span className="text-xs font-extrabold text-emerald-600">{formatMoney(p.amount)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card card-pad">
            <h2 className="section-title">إجراءات سريعة</h2>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {[
                { href: "/fees", icon: ReceiptText, label: "الفواتير" },
                { href: "/expenses", icon: TrendingDown, label: "المصروفات" },
                { href: "/reports?type=fees", icon: FileBarChart, label: "تقرير الرسوم" },
                { href: "/reports?type=expenses", icon: CalendarClock, label: "تقرير المصروفات" },
              ].map((a) => {
                const Icon = a.icon;
                return (
                  <Link key={a.href} href={a.href} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-[11px] font-bold text-slate-600 transition hover:border-brand-300 hover:bg-brand-50/40">
                    <Icon className="h-3.5 w-3.5 text-brand-600" />
                    {a.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
