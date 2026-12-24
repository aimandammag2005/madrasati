"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { notifyAudience } from "@/lib/notifications";
import { AUDIENCES } from "@/lib/constants";
import type { ActionState } from "@/lib/action-state";

export async function createAnnouncementAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "TEACHER");
  const schoolId = user.schoolId!;
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const audience = String(formData.get("audience") ?? "ALL");

  if (!title || !body) return { error: "عنوان الإعلان ونصه مطلوبان." };
  if (!(audience in AUDIENCES)) return { error: "الفئة المستهدفة غير صالحة." };

  const announcement = await prisma.announcement.create({
    data: { schoolId, title, body, audience, createdByName: user.name },
  });

  await notifyAudience(schoolId, audience, {
    title: "يوجد إعلان من المدرسة",
    body: `${title} — ${body.length > 120 ? body.slice(0, 120) + "…" : body}`,
    type: "ANNOUNCEMENT",
    link: "/announcements",
  });

  await logAudit({
    user,
    action: "نشر إعلان",
    entity: "إعلان",
    entityId: announcement.id,
    meta: `${title} (${AUDIENCES[audience]})`,
  });
  revalidatePath("/announcements");
  revalidatePath("/notifications");
  return { success: "تم نشر الإعلان وإرسال الإشعارات للفئة المستهدفة." };
}

export async function deleteAnnouncementAction(formData: FormData) {
  const user = await requireSchoolRole("SCHOOL_ADMIN");
  const schoolId = user.schoolId!;
  const id = String(formData.get("announcementId") ?? "");
  const announcement = await prisma.announcement.findFirst({ where: { id, schoolId } });
  if (!announcement) return;
  await prisma.announcement.delete({ where: { id } });
  await logAudit({ user, action: "حذف", entity: "إعلان", entityId: id, meta: announcement.title });
  revalidatePath("/announcements");
}
