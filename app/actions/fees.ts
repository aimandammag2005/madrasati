"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { notifyUser } from "@/lib/notifications";
import { formatDate, formatMoney } from "@/lib/utils";
import type { ActionState } from "@/lib/action-state";

export async function createFeeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "ACCOUNTANT");
  const schoolId = user.schoolId!;

  const name = String(formData.get("name") ?? "").trim();
  const amount = Number(formData.get("amount"));
  const dueRaw = String(formData.get("dueDate") ?? "");
  const description = String(formData.get("description") ?? "").trim() || null;
  const classRoomId = String(formData.get("classRoomId") ?? "").trim() || null;

  if (!name || !dueRaw) return { error: "اسم الرسم وتاريخ الاستحقاق مطلوبان." };
  if (!Number.isFinite(amount) || amount <= 0) return { error: "قيمة الرسم يجب أن تكون أكبر من صفر." };
  const dueDate = new Date(`${dueRaw}T00:00:00.000Z`);
  if (Number.isNaN(dueDate.getTime())) return { error: "تاريخ الاستحقاق غير صالح." };

  if (classRoomId) {
    const cls = await prisma.classRoom.findFirst({ where: { id: classRoomId, schoolId } });
    if (!cls) return { error: "الفصل المحدد غير صالح." };
  }

  const fee = await prisma.fee.create({
    data: { schoolId, name, amount, dueDate, description, classRoomId },
  });
  await logAudit({ user, action: "إنشاء", entity: "رسم دراسي", entityId: fee.id, meta: `${name} — ${formatMoney(amount)}` });
  revalidatePath("/fees");
  return { success: `تمت إضافة الرسم "${name}". يمكنك الآن إصدار الفواتير منه.` };
}

export async function deleteFeeAction(formData: FormData) {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "ACCOUNTANT");
  const schoolId = user.schoolId!;
  const id = String(formData.get("feeId") ?? "");
  const fee = await prisma.fee.findFirst({ where: { id, schoolId }, include: { _count: { select: { invoices: true } } } });
  if (!fee || fee._count.invoices > 0) return;
  await prisma.fee.delete({ where: { id } });
  await logAudit({ user, action: "حذف", entity: "رسم دراسي", entityId: id, meta: fee.name });
  revalidatePath("/fees");
}

export async function generateInvoicesAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "ACCOUNTANT");
  const schoolId = user.schoolId!;
  const feeId = String(formData.get("feeId") ?? "");
  const classRoomId = String(formData.get("classRoomId") ?? "").trim() || null;

  const fee = await prisma.fee.findFirst({ where: { id: feeId, schoolId } });
  if (!fee) return { error: "اختر رسماً صالحاً أولاً." };

  const students = await prisma.student.findMany({
    where: {
      schoolId,
      status: "ACTIVE",
      ...(classRoomId ? { classRoomId } : {}),
    },
    select: { id: true, name: true, parent: { select: { userId: true } } },
  });
  if (students.length === 0) return { error: "لا يوجد طلاب نشطون في النطاق المحدد." };

  const existing = await prisma.invoice.findMany({
    where: { schoolId, feeId, studentId: { in: students.map((s) => s.id) } },
    select: { studentId: true },
  });
  const existingIds = new Set(existing.map((e) => e.studentId));
  const targets = students.filter((s) => !existingIds.has(s.id));

  if (targets.length === 0) return { error: "جميع الطلاب في النطاق لديهم فواتير لهذا الرسم بالفعل." };

  await prisma.invoice.createMany({
    data: targets.map((s) => ({
      schoolId,
      studentId: s.id,
      feeId: fee.id,
      title: fee.name,
      amount: fee.amount,
      paidAmount: 0,
      status: "UNPAID",
      dueDate: fee.dueDate,
    })),
  });

  const notifications = targets.flatMap((st) =>
    st.parent?.userId
      ? [
          {
            userId: st.parent.userId,
            schoolId,
            title: "صدرت فاتورة جديدة",
            body: `${fee.name} للطالب ${st.name} بمبلغ ${formatMoney(fee.amount)} — تاريخ الاستحقاق ${formatDate(fee.dueDate)}.`,
            type: "FEE",
            link: "/fees",
          },
        ]
      : []
  );
  if (notifications.length > 0) {
    await prisma.notification.createMany({ data: notifications });
  }

  await logAudit({
    user,
    action: "إصدار فواتير",
    entity: "فواتير",
    meta: `${fee.name} — ${targets.length} فاتورة`,
  });
  revalidatePath("/fees");
  revalidatePath("/dashboard");
  return { success: `تم إصدار ${targets.length} فاتورة بمبلغ ${formatMoney(fee.amount)} لكل طالب.` };
}

export async function recordPaymentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "ACCOUNTANT");
  const schoolId = user.schoolId!;
  const invoiceId = String(formData.get("invoiceId") ?? "");
  const amount = Number(formData.get("amount"));
  const method = String(formData.get("method") ?? "CASH");
  const reference = String(formData.get("reference") ?? "").trim() || null;

  if (!["CASH", "BANK_TRANSFER", "CARD", "STC_PAY"].includes(method)) {
    return { error: "طريقة الدفع غير صالحة." };
  }

  if (!Number.isFinite(amount) || amount <= 0) return { error: "أدخل مبلغاً صحيحاً أكبر من صفر." };
  if (amount > 1_000_000) return { error: "المبلغ المدخل أكبر من الحد المسموح." };

  // قراءة الفاتورة والتحقق منها وتحديثها داخل معاملة واحدة لمنع تعارض الدفعات المتزامنة
  const result = await prisma.$transaction(async (tx) => {
    const invoice = await tx.invoice.findFirst({
      where: { id: invoiceId, schoolId },
      include: { student: { include: { parent: { select: { userId: true } } } } },
    });
    if (!invoice) return { error: "الفاتورة غير موجودة." };

    const remaining = invoice.amount - invoice.paidAmount;
    if (remaining <= 0) return { error: "هذه الفاتورة مسددة بالكامل." };
    if (amount > remaining + 0.001) {
      return { error: `المبلغ يتجاوز المتبقي (${formatMoney(remaining)}).` };
    }

    const newPaid = Math.min(invoice.paidAmount + amount, invoice.amount);
    const newStatus = newPaid >= invoice.amount ? "PAID" : "PARTIAL";

    await tx.payment.create({
      data: {
        schoolId,
        invoiceId,
        amount,
        method,
        reference,
        recordedByName: user.name,
      },
    });
    await tx.invoice.update({
      where: { id: invoiceId },
      data: { paidAmount: newPaid, status: newStatus },
    });

    return { invoice, newPaid, newStatus };
  });

  if ("error" in result) return { error: result.error };
  const { invoice, newPaid, newStatus } = result;

  if (invoice.student.parent?.userId) {
    await notifyUser(invoice.student.parent.userId, schoolId, {
      title: newStatus === "PAID" ? "تم سداد الفاتورة" : "تم تسجيل دفعة",
      body:
        newStatus === "PAID"
          ? `تم سداد فاتورة ${invoice.title} للطالب ${invoice.student.name} بالكامل. شكراً لكم.`
          : `تم تسجيل دفعة بمبلغ ${formatMoney(amount)} على فاتورة ${invoice.title} للطالب ${invoice.student.name}. المتبقي: ${formatMoney(invoice.amount - newPaid)}.`,
      type: "FEE",
      link: "/fees",
    });
  }

  await logAudit({
    user,
    action: "تسجيل دفعة",
    entity: "فاتورة",
    entityId: invoiceId,
    meta: `${formatMoney(amount)} — ${invoice.student.name} — ${method}`,
  });

  revalidatePath("/fees");
  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath("/dashboard");
  return {
    success:
      newStatus === "PAID"
        ? `تم تسجيل الدفعة وسداد الفاتورة بالكامل (${formatMoney(amount)}).`
        : `تم تسجيل الدفعة بمبلغ ${formatMoney(amount)}. المتبقي: ${formatMoney(invoice.amount - newPaid)}.`,
  };
}
