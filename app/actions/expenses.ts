"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import type { ActionState } from "@/lib/action-state";

export async function createExpenseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "ACCOUNTANT");
  const schoolId = user.schoolId!;

  const title = String(formData.get("title") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const amount = Number(formData.get("amount"));
  const dateRaw = String(formData.get("date") ?? "");
  const note = String(formData.get("note") ?? "").trim() || null;

  if (!title || !category || !dateRaw) return { error: "البيان والتصنيف والتاريخ مطلوبة." };
  if (!Number.isFinite(amount) || amount <= 0) return { error: "المبلغ يجب أن يكون أكبر من صفر." };
  const date = new Date(`${dateRaw}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return { error: "التاريخ غير صالح." };

  const expense = await prisma.expense.create({
    data: { schoolId, title, category, amount, date, note, recordedByName: user.name },
  });
  await logAudit({ user, action: "إنشاء", entity: "مصروف", entityId: expense.id, meta: `${title} — ${amount}` });
  revalidatePath("/expenses");
  revalidatePath("/dashboard");
  return { success: `تم تسجيل المصروف "${title}" بنجاح.` };
}

export async function deleteExpenseAction(formData: FormData) {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "ACCOUNTANT");
  const schoolId = user.schoolId!;
  const id = String(formData.get("expenseId") ?? "");
  const expense = await prisma.expense.findFirst({ where: { id, schoolId } });
  if (!expense) return;
  await prisma.expense.delete({ where: { id } });
  await logAudit({ user, action: "حذف", entity: "مصروف", entityId: id, meta: expense.title });
  revalidatePath("/expenses");
  revalidatePath("/dashboard");
}
