"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import type { ActionState } from "@/lib/action-state";

function revalidateAcademics() {
  revalidatePath("/academics");
  revalidatePath("/timetable");
  revalidatePath("/students");
  revalidatePath("/exams");
  revalidatePath("/homework");
  revalidatePath("/dashboard");
}

export async function createGradeLevelAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireSchoolRole("SCHOOL_ADMIN");
  const schoolId = user.schoolId!;
  const name = String(formData.get("name") ?? "").trim();
  const orderRaw = String(formData.get("order") ?? "").trim();
  if (!name) return { error: "اسم المرحلة/الصف مطلوب." };

  try {
    const order = orderRaw ? Number(orderRaw) : await prisma.gradeLevel.count({ where: { schoolId } }) + 1;
    await prisma.gradeLevel.create({ data: { schoolId, name, order: Number.isFinite(order) ? order : 1 } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "هذه المرحلة/الصف موجودة بالفعل." };
    }
    throw error;
  }
  await logAudit({ user, action: "إنشاء", entity: "مرحلة دراسية", meta: name });
  revalidateAcademics();
  return { success: `تمت إضافة ${name}.` };
}

export async function deleteGradeLevelAction(formData: FormData) {
  const user = await requireSchoolRole("SCHOOL_ADMIN");
  const schoolId = user.schoolId!;
  const id = String(formData.get("gradeLevelId") ?? "");
  const grade = await prisma.gradeLevel.findFirst({ where: { id, schoolId }, include: { _count: { select: { classes: true } } } });
  if (!grade) return;
  if (grade._count.classes > 0) return; // لا يمكن حذف مرحلة تحتوي فصولاً
  await prisma.gradeLevel.delete({ where: { id } });
  await logAudit({ user, action: "حذف", entity: "مرحلة دراسية", meta: grade.name });
  revalidateAcademics();
}

export async function createClassAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireSchoolRole("SCHOOL_ADMIN");
  const schoolId = user.schoolId!;
  const gradeLevelId = String(formData.get("gradeLevelId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const capacityRaw = String(formData.get("capacity") ?? "").trim();
  const capacity = capacityRaw ? Number(capacityRaw) : 30;

  if (!gradeLevelId || !name) return { error: "الصف واسم الشعبة مطلوبان." };
  if (!Number.isFinite(capacity) || capacity < 1 || capacity > 100) return { error: "السعة يجب أن تكون بين 1 و 100." };

  const grade = await prisma.gradeLevel.findFirst({ where: { id: gradeLevelId, schoolId } });
  if (!grade) return { error: "الصف الدراسي غير صالح." };

  try {
    await prisma.classRoom.create({ data: { schoolId, gradeLevelId, name, capacity } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "توجد شعبة بنفس الاسم في هذا الصف." };
    }
    throw error;
  }
  await logAudit({ user, action: "إنشاء", entity: "فصل دراسي", meta: `${grade.name} - ${name}` });
  revalidateAcademics();
  return { success: `تمت إضافة الشعبة ${name} في ${grade.name}.` };
}

export async function deleteClassAction(formData: FormData) {
  const user = await requireSchoolRole("SCHOOL_ADMIN");
  const schoolId = user.schoolId!;
  const id = String(formData.get("classId") ?? "");
  const cls = await prisma.classRoom.findFirst({
    where: { id, schoolId },
    include: { gradeLevel: true, _count: { select: { students: true } } },
  });
  if (!cls || cls._count.students > 0) return;
  await prisma.classRoom.delete({ where: { id } });
  await logAudit({ user, action: "حذف", entity: "فصل دراسي", meta: `${cls.gradeLevel.name} - ${cls.name}` });
  revalidateAcademics();
}

export async function createSubjectAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireSchoolRole("SCHOOL_ADMIN");
  const schoolId = user.schoolId!;
  const name = String(formData.get("name") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim().toUpperCase() || null;
  if (!name) return { error: "اسم المادة مطلوب." };

  try {
    await prisma.subject.create({ data: { schoolId, name, code } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "هذه المادة موجودة بالفعل." };
    }
    throw error;
  }
  await logAudit({ user, action: "إنشاء", entity: "مادة دراسية", meta: name });
  revalidateAcademics();
  return { success: `تمت إضافة مادة ${name}.` };
}

export async function deleteSubjectAction(formData: FormData) {
  const user = await requireSchoolRole("SCHOOL_ADMIN");
  const schoolId = user.schoolId!;
  const id = String(formData.get("subjectId") ?? "");
  const subject = await prisma.subject.findFirst({
    where: { id, schoolId },
    include: {
      _count: { select: { teachers: true, timetable: true, exams: true, homework: true } },
    },
  });
  if (!subject) return;
  const used =
    subject._count.teachers + subject._count.timetable + subject._count.exams + subject._count.homework > 0;
  if (used) return;
  await prisma.subject.delete({ where: { id } });
  await logAudit({ user, action: "حذف", entity: "مادة دراسية", meta: subject.name });
  revalidateAcademics();
}
