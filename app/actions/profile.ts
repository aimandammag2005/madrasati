"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSessionCookie, requireSession } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import type { ActionState } from "@/lib/action-state";

export async function updateProfileAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession();
  const name = String(formData.get("name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim() || null;

  if (!name) return { error: "الاسم مطلوب." };
  if (name.length > 80) return { error: "الاسم طويل جداً (80 حرفاً كحد أقصى)." };
  if (phone && phone.length > 30) return { error: "رقم الجوال غير صالح." };

  await prisma.user.update({ where: { id: session.id }, data: { name, phone } });
  await logAudit({ user: { ...session, name }, action: "تعديل", entity: "الملف الشخصي", entityId: session.id });
  revalidatePath("/profile");
  return { success: "تم تحديث بياناتك الشخصية." };
}

export async function changePasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession();
  const current = String(formData.get("currentPassword") ?? "");
  const next = String(formData.get("newPassword") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");

  if (!current || !next || !confirm) return { error: "جميع الحقول مطلوبة." };
  if (next.length < 6) return { error: "كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل." };
  if (next.length > 128) return { error: "كلمة المرور الجديدة طويلة جداً (128 حرفاً كحد أقصى)." };
  if (next !== confirm) return { error: "كلمة المرور الجديدة وتأكيدها غير متطابقين." };
  if (next === current) return { error: "كلمة المرور الجديدة يجب أن تختلف عن الحالية." };

  const user = await prisma.user.findUnique({ where: { id: session.id } });
  if (!user) return { error: "الحساب غير موجود." };

  const valid = await bcrypt.compare(current, user.passwordHash);
  if (!valid) return { error: "كلمة المرور الحالية غير صحيحة." };

  const passwordHash = await bcrypt.hash(next, 10);
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
  // إصدار رمز جلسة جديد للجهاز الحالي؛ بقية الأجهزة/الرموز القديمة تُلغى تلقائياً
  await createSessionCookie(user.id, passwordHash);
  await logAudit({ user: session, action: "تعديل", entity: "كلمة المرور" });
  return { success: "تم تغيير كلمة المرور بنجاح، وتم إنهاء الجلسات الأخرى المرتبطة بحسابك." };
}
