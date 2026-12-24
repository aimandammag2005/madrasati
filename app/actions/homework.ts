"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { notifyClassParents, notifyClassStudents } from "@/lib/notifications";
import { formatDate } from "@/lib/utils";
import type { ActionState } from "@/lib/action-state";

export async function createHomeworkAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "TEACHER");
  const schoolId = user.schoolId!;

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const subjectId = String(formData.get("subjectId") ?? "");
  const classRoomId = String(formData.get("classRoomId") ?? "");
  const dueRaw = String(formData.get("dueDate") ?? "");
  const teacherIdInput = String(formData.get("teacherId") ?? "").trim() || null;

  if (!title || !subjectId || !classRoomId || !dueRaw) {
    return { error: "العنوان والمادة والفصل وموعد التسليم مطلوبة." };
  }
  const dueDate = new Date(`${dueRaw}T00:00:00.000Z`);
  if (Number.isNaN(dueDate.getTime())) return { error: "موعد التسليم غير صالح." };

  const [cls, subject] = await Promise.all([
    prisma.classRoom.findFirst({ where: { id: classRoomId, schoolId }, include: { gradeLevel: true } }),
    prisma.subject.findFirst({ where: { id: subjectId, schoolId } }),
  ]);
  if (!cls || !subject) return { error: "الفصل أو المادة غير صالحة." };

  let teacherId: string | null = null;
  if (user.role === "TEACHER") {
    const teacher = await prisma.teacher.findUnique({ where: { userId: user.id } });
    teacherId = teacher?.id ?? null;
  } else if (teacherIdInput) {
    const teacher = await prisma.teacher.findFirst({ where: { id: teacherIdInput, schoolId } });
    if (!teacher) return { error: "المعلم المختار غير صالح." };
    teacherId = teacher.id;
  }

  const homework = await prisma.homework.create({
    data: {
      schoolId,
      title,
      description,
      subjectId,
      classRoomId,
      teacherId,
      dueDate,
      createdByName: user.name,
    },
  });

  const body = `${title} — ${subject.name}، ${cls.gradeLevel.name} - ${cls.name}. موعد التسليم: ${formatDate(dueDate)}.`;
  await notifyClassStudents(schoolId, classRoomId, {
    title: "أضيف واجب جديد",
    body,
    type: "HOMEWORK",
    link: "/homework",
  });
  await notifyClassParents(schoolId, classRoomId, {
    title: "أضيف واجب جديد",
    body,
    type: "HOMEWORK",
    link: "/homework",
  });

  await logAudit({
    user,
    action: "إنشاء",
    entity: "واجب",
    entityId: homework.id,
    meta: `${title} — ${cls.gradeLevel.name} - ${cls.name}`,
  });
  revalidatePath("/homework");
  revalidatePath("/dashboard");
  redirect("/homework?created=1");
}

export async function deleteHomeworkAction(formData: FormData) {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "TEACHER");
  const schoolId = user.schoolId!;
  const id = String(formData.get("homeworkId") ?? "");
  const homework = await prisma.homework.findFirst({ where: { id, schoolId } });
  if (!homework) redirect("/homework");

  if (user.role === "TEACHER") {
    const teacher = await prisma.teacher.findUnique({ where: { userId: user.id } });
    if (!teacher || (homework.teacherId !== teacher.id && homework.createdByName !== user.name)) {
      redirect("/homework?error=forbidden");
    }
  }

  await prisma.homework.delete({ where: { id } });
  await logAudit({ user, action: "حذف", entity: "واجب", entityId: id, meta: homework.title });
  revalidatePath("/homework");
  redirect("/homework?deleted=1");
}
