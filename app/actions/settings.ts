"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { parseSettings } from "@/lib/utils";
import type { ActionState } from "@/lib/action-state";

export async function updateSchoolSettingsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireSchoolRole("SCHOOL_ADMIN");
  const schoolId = user.schoolId!;

  const name = String(formData.get("name") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim() || null;
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const email = String(formData.get("email") ?? "").trim().toLowerCase() || null;
  const stage = String(formData.get("stage") ?? "").trim() || null;
  const feeReminderDays = Number(formData.get("feeReminderDays") ?? 3);

  if (!name || !city) return { error: "اسم المدرسة والمدينة مطلوبان." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "البريد الإلكتروني غير صالح." };
  if (!Number.isFinite(feeReminderDays) || feeReminderDays < 0 || feeReminderDays > 30) {
    return { error: "أيام التذكير بالرسوم يجب أن تكون بين 0 و 30." };
  }

  const school = await prisma.school.findUnique({ where: { id: schoolId } });
  if (!school) return { error: "المدرسة غير موجودة." };

  const current = parseSettings(school.settings);
  const nextSettings = {
    ...current,
    smsEnabled: formData.get("smsEnabled") === "on",
    whatsappEnabled: formData.get("whatsappEnabled") === "on",
    emailEnabled: formData.get("emailEnabled") === "on",
    attendanceNotif: formData.get("attendanceNotif") === "on",
    gradeNotif: formData.get("gradeNotif") === "on",
    homeworkNotif: formData.get("homeworkNotif") === "on",
    feeReminderDays: Math.round(feeReminderDays),
  };

  await prisma.school.update({
    where: { id: schoolId },
    data: { name, city, address, phone, email, stage, settings: JSON.stringify(nextSettings) },
  });

  await logAudit({ user, action: "تعديل", entity: "إعدادات المدرسة", meta: name });
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return { success: "تم حفظ إعدادات المدرسة بنجاح." };
}
