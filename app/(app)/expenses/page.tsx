import Link from "next/link";
import type { Metadata } from "next";
import {
  TrendingDown,
  Plus,
  Wallet,
  CalendarDays,
  ReceiptText,
  Trash2,
  Search,
  Download,
  PieChart,
  ArrowLeft,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { createExpenseAction, deleteExpenseAction } from "@/app/actions/expenses";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { StateForm } from "@/components/forms/StateForm";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { ProgressBar } from "@/components/charts/ProgressBar";
import { formatDate, formatMoney, percent, cn } from "@/lib/utils";
import { EXPENSE_CATEGORIES } from "@/lib/constants";

export const metadata: Metadata = { title: "المصروفات" };

function localDateISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const CATEGORY_COLORS = [
  "bg-brand-500",
  "bg-sky-500",
  "bg-violet-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-teal-500",
  "bg-slate-500",
];

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: { q?: string; category?: string };
}) {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "ACCOUNTANT");
  const schoolId = user.schoolId;
  const q = (searchParams.q ?? "").trim();
  const category = (searchParams.category ?? "").trim();

  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1));
  const yearStart = new Date(Date.UTC(now.getFullYear(), 0, 1));

  const [expenses, allExpenses, monthTotal, yearTotal] = await Promise.all([
    prisma.expense.findMany({
      where: {
        schoolId,
        ...(category ? { category } : {}),
        ...(q
          ? {
              OR: [
                { title: { contains: q } },
                { note: { contains: q } },
                { recordedByName: { contains: q } },
              ],
            }
          : {}),
      },
      orderBy: { date: "desc" },
      take: 300,
    }),
    prisma.expense.findMany({
      where: { schoolId },
      select: { category: true, amount: true, date: true },
    }),
    prisma.expense.aggregate({
      where: { schoolId, date: { gte: monthStart } },
      _sum: { amount: true },
    }),
    prisma.expense.aggregate({
      where: { schoolId, date: { gte: yearStart } },
      _sum: { amount: true },
    }),
  ]);

  const total = allExpenses.reduce((s, e) => s + e.amount, 0);
  const monthSum = monthTotal._sum.amount ?? 0;
  const yearSum = yearTotal._sum.amount ?? 0;
  const avg = allExpenses.length ? total / allExpenses.length : 0;

  const byCategory: { name: string; amount: number; count: number; color: string }[] = EXPENSE_CATEGORIES.map(
    (c, idx): { name: string; amount: number; count: number; color: string } => {
    const items = allExpenses.filter((e) => e.category === c);
    return {
      name: c,
      amount: items.reduce((s, e) => s + e.amount, 0),
      count: items.length,
      color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
    };
  })
    .concat(
      Array.from(new Set(allExpenses.map((e) => e.category)))
        .filter((c) => !(EXPENSE_CATEGORIES as readonly string[]).includes(c))
        .map((c) => {
          const items = allExpenses.filter((e) => e.category === c);
          return {
            name: c,
            amount: items.reduce((s, e) => s + e.amount, 0),
            count: items.length,
            color: "bg-slate-400",
          };
        })
    )
    .sort((a, b) => b.amount - a.amount);

  const maxCategory = Math.max(...byCategory.map((c) => c.amount), 1);
  const isFiltered = Boolean(q || category);

  return (
    <div className="space-y-6">
      <PageHeader
        title="المصروفات"
        subtitle="تسجيل ومتابعة مصروفات المدرسة التشغيلية والتعليمية وتحليل بنود الإنفاق"
        actions={
          <a href="/api/export?type=expenses" className="btn-secondary">
            <Download className="h-4 w-4" />
            تصدير Excel
          </a>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="إجمالي المصروفات" value={formatMoney(total)} hint={`${allExpenses.length} عملية مصروف`} icon={<TrendingDown className="h-5 w-5" />} tone="brand" />
        <StatCard title="مصروفات هذا الشهر" value={formatMoney(monthSum)} hint={`${percent(monthSum, total)}% من الإجمالي`} icon={<CalendarDays className="h-5 w-5" />} tone="sky" />
        <StatCard title="مصروفات هذا العام" value={formatMoney(yearSum)} hint={`منذ بداية السنة المالية`} icon={<Wallet className="h-5 w-5" />} tone="violet" />
        <StatCard title="متوسط العملية" value={formatMoney(Math.round(avg))} hint="متوسط قيمة المصروف الواحد" icon={<ReceiptText className="h-5 w-5" />} tone="amber" />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {byCategory.length > 0 && total > 0 && (
            <div className="card card-pad">
              <div className="mb-4 flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                  <PieChart className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="section-title">توزيع المصروفات حسب البند</h2>
                  <p className="muted mt-0.5">إجمالي الإنفاق لكل تصنيف</p>
                </div>
              </div>
              <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                {byCategory.map((c) => (
                  <div key={c.name}>
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-600">
                        {c.name} <span className="text-slate-400">({c.count})</span>
                      </span>
                      <span className="font-extrabold text-slate-700">{formatMoney(c.amount)}</span>
                    </div>
                    <ProgressBar value={(c.amount / maxCategory) * 100} color={c.color} height="h-2.5" />
                    <p className="mt-1 text-[10px] font-semibold text-slate-400">{percent(c.amount, total)}% من إجمالي المصروفات</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card overflow-hidden">
            <div className="border-b border-slate-100 p-4 sm:p-5">
              <div className="mb-4">
                <h2 className="section-title">سجل المصروفات</h2>
                <p className="muted mt-0.5">آخر {expenses.length} عملية مسجلة</p>
              </div>
              <form method="GET" className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    name="q"
                    defaultValue={q}
                    placeholder="ابحث في بيان المصروف أو الملاحظات..."
                    className="input pr-10"
                  />
                </div>
                <select name="category" defaultValue={category} className="input sm:w-48">
                  <option value="">جميع البنود</option>
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <button type="submit" className="btn-primary shrink-0">
                  <Search className="h-4 w-4" />
                  بحث
                </button>
                {isFiltered && <Link href="/expenses" className="btn-ghost shrink-0">مسح</Link>}
              </form>
            </div>

            {expenses.length === 0 ? (
              <EmptyState
                icon={<TrendingDown className="h-7 w-7" />}
                title={isFiltered ? "لا توجد مصروفات مطابقة" : "لم تسجل مصروفات بعد"}
                description={
                  isFiltered
                    ? "جرّب تغيير كلمات البحث أو البند."
                    : "سجّل أول مصروف للمدرسة من نموذج «تسجيل مصروف جديد» لبدء متابعة الإنفاق."
                }
              />
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>البيان</th>
                      <th>البند</th>
                      <th>التاريخ</th>
                      <th>المبلغ</th>
                      <th>سجّله</th>
                      <th>إجراء</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.map((e, idx) => {
                      const colorIdx = EXPENSE_CATEGORIES.indexOf(e.category as (typeof EXPENSE_CATEGORIES)[number]);
                      return (
                        <tr key={e.id}>
                          <td className="text-xs text-slate-400">{idx + 1}</td>
                          <td className="max-w-[260px] whitespace-normal">
                            <p className="text-xs font-extrabold text-slate-800">{e.title}</p>
                            {e.note && <p className="mt-0.5 text-[11px] text-slate-400">{e.note}</p>}
                          </td>
                          <td>
                            <span className="badge bg-slate-100 text-slate-600">
                              <span className={cn("h-2 w-2 rounded-full", CATEGORY_COLORS[colorIdx >= 0 ? colorIdx % CATEGORY_COLORS.length : 6])} />
                              {e.category}
                            </span>
                          </td>
                          <td className="text-xs font-semibold text-slate-500">{formatDate(e.date)}</td>
                          <td className="text-xs font-extrabold text-rose-600">{formatMoney(e.amount)}</td>
                          <td className="text-xs text-slate-500">{e.recordedByName ?? "—"}</td>
                          <td>
                            <form action={deleteExpenseAction}>
                              <input type="hidden" name="expenseId" value={e.id} />
                              <ConfirmSubmit
                                message={`سيتم حذف المصروف «${e.title}» بقيمة ${formatMoney(e.amount)} نهائياً. هل أنت متأكد؟`}
                                className="!p-2 text-slate-400 hover:!bg-rose-50 hover:!text-rose-600"
                                title="حذف المصروف"
                              >
                                <Trash2 className="h-4 w-4" />
                              </ConfirmSubmit>
                            </form>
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

        <div className="space-y-5">
          <div className="card card-pad">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <Plus className="h-5 w-5" />
              </span>
              <div>
                <h2 className="section-title">تسجيل مصروف جديد</h2>
                <p className="muted mt-0.5">إضافة عملية إنفاق للمدرسة</p>
              </div>
            </div>
            <StateForm action={createExpenseAction} submitLabel="حفظ المصروف" pendingLabel="جارٍ حفظ المصروف...">
              <div className="space-y-3.5">
                <div>
                  <label className="label" htmlFor="exp-title">بيان المصروف *</label>
                  <input id="exp-title" name="title" required className="input" placeholder="مثال: فاتورة الكهرباء — نوفمبر" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label" htmlFor="exp-category">البند *</label>
                    <select id="exp-category" name="category" required className="input" defaultValue="">
                      <option value="" disabled>اختر البند...</option>
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="exp-amount">المبلغ (ر.س) *</label>
                    <input id="exp-amount" name="amount" type="number" required min="0.01" step="0.01" className="input" placeholder="0.00" dir="ltr" />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="exp-date">تاريخ المصروف *</label>
                  <input id="exp-date" name="date" type="date" required defaultValue={localDateISO()} className="input" dir="ltr" />
                </div>
                <div>
                  <label className="label" htmlFor="exp-note">ملاحظات</label>
                  <textarea id="exp-note" name="note" rows={3} className="input resize-none" placeholder="تفاصيل إضافية، رقم الفاتورة، المورد..." />
                </div>
              </div>
            </StateForm>
          </div>

          <div className="card card-pad">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <ReceiptText className="h-4 w-4" />
              </span>
              <div className="text-xs leading-relaxed text-slate-500">
                <p className="font-extrabold text-slate-700">ملاحظة محاسبية</p>
                <p className="mt-1">
                  تُحتسب المصروفات ضمن التقارير المالية للمدرسة. راجع بند «أخرى» لتسجيل المصروفات غير المصنفة، ويمكنك تصدير السجل إلى Excel من الزر أعلى الصفحة.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl bg-slate-900 px-4 py-3.5 text-white">
            <div>
              <p className="text-[11px] font-semibold text-slate-400">صافي الشهر الحالي</p>
              <p className="mt-0.5 text-sm font-black">{formatMoney(monthSum)}</p>
            </div>
            <Link href="/reports?type=expenses" className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-bold hover:bg-white/20">
              تقرير المصروفات
              <ArrowLeft className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
