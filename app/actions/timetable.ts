"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import type { ActionState } from "@/lib/action-state";

export async function saveTimetableSlotAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireSchoolRole("SCHOOL_ADMIN");
  const schoolId = user.schoolId!;

  const id = String(formData.get("slotId") ?? "").trim() || null;
  const classRoomId = String(formData.get("classRoomId") ?? "");
  const subjectId = String(formData.get("subjectId") ?? "");
  const teacherId = String(formData.get("teacherId") ?? "").trim() || null;
  const dayOfWeek = Number(formData.get("dayOfWeek"));
  const period = Number(formData.get("period"));
  const startTime = String(formData.get("startTime") ?? "").trim();
  const endTime = String(formData.get("endTime") ?? "").trim();

  if (!classRoomId || !subjectId) return { error: "الفصل والمادة مطلوبان." };
  if (![0, 1, 2, 3, 4].includes(dayOfWeek)) return { error: "يوم الأسبوع غير صالح (الأحد إلى الخميس)." };
  if (!Number.isInteger(period) || period < 1 || period > 8) return { error: "رقم الحصة يجب أن يكون بين 1 و 8." };
  if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) {
    return { error: "صيغة الوقت غير صحيحة (HH:MM)." };
  }
  if (startTime >= endTime) return { error: "وقت البداية يجب أن يسبق وقت النهاية." };

  const [cls, subject] = await Promise.all([
    prisma.classRoom.findFirst({ where: { id: classRoomId, schoolId }, include: { gradeLevel: true } }),
    prisma.subject.findFirst({ where: { id: subjectId, schoolId } }),
  ]);
  if (!cls || !subject) return { error: "الفصل أو المادة غير صالحة." };

  if (teacherId) {
    const teacher = await prisma.teacher.findFirst({ where: { id: teacherId, schoolId } });
    if (!teacher) return { error: "المعلم المختار غير صالح." };
    const teacherConflict = await prisma.timetableSlot.findFirst({
      where: {
        schoolId,
        teacherId,
        dayOfWeek,
        period,
        ...(id ? { id: { not: id } } : {}),
      },
      include: { classRoom: { include: { gradeLevel: true } } },
    });
    if (teacherConflict) {
      return { error: `المعلم مشغول في نفس الحصة مع ${teacherConflict.classRoom.gradeLevel.name} - ${teacherConflict.classRoom.name}.` };
    }
  }

  const classConflict = await prisma.timetableSlot.findFirst({
    where: {
      schoolId,
      classRoomId,
      dayOfWeek,
      period,
      ...(id ? { id: { not: id } } : {}),
    },
  });
  if (classConflict) return { error: "يوجد حصة أخرى لهذا الفصل في نفس اليوم والحصة. عدّل الحصة الموجودة بدلاً من الإضافة." };

  const data = { schoolId, classRoomId, subjectId, teacherId, dayOfWeek, period, startTime, endTime };

  if (id) {
    const existing = await prisma.timetableSlot.findFirst({ where: { id, schoolId } });
    if (!existing) return { error: "الحصة غير موجودة." };
    await prisma.timetableSlot.update({ where: { id }, data });
    await logAudit({ user, action: "تعديل", entity: "حصة دراسية", entityId: id, meta: `${cls.gradeLevel.name} - ${cls.name} / ${subject.name}` });
  } else {
    const created = await prisma.timetableSlot.create({ data });
    await logAudit({ user, action: "إنشاء", entity: "حصة دراسية", entityId: created.id, meta: `${cls.gradeLevel.name} - ${cls.name} / ${subject.name}` });
  }

  revalidatePath("/timetable");
  return { success: `تم حفظ الحصة: ${subject.name} — ${cls.gradeLevel.name} - ${cls.name}.` };
}

export async function deleteTimetableSlotAction(formData: FormData) {
  const user = await requireSchoolRole("SCHOOL_ADMIN");
  const schoolId = user.schoolId!;
  const id = String(formData.get("slotId") ?? "");
  const classId = String(formData.get("classId") ?? "");
  const slot = await prisma.timetableSlot.findFirst({ where: { id, schoolId } });
  if (slot) {
    await prisma.timetableSlot.delete({ where: { id } });
    await logAudit({ user, action: "حذف", entity: "حصة دراسية", entityId: id, meta: `يوم ${slot.dayOfWeek} — الحصة ${slot.period}` });
  }
  revalidatePath("/timetable");
  redirect(classId ? `/timetable?classId=${classId}` : "/timetable");
}

export async function copyTimetableDayAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireSchoolRole("SCHOOL_ADMIN");
  const schoolId = user.schoolId!;
  const classRoomId = String(formData.get("classRoomId") ?? "");
  const fromDay = Number(formData.get("fromDay"));
  const toDay = Number(formData.get("toDay"));

  if (!classRoomId) return { error: "اختر الفصل أولاً." };
  if (![0, 1, 2, 3, 4].includes(fromDay) || ![0, 1, 2, 3, 4].includes(toDay)) {
    return { error: "اختر أياماً صحيحة." };
  }
  if (fromDay === toDay) return { error: "لا يمكن النسخ إلى نفس اليوم." };

  const cls = await prisma.classRoom.findFirst({ where: { id: classRoomId, schoolId } });
  if (!cls) return { error: "الفصل غير موجود." };

  const source = await prisma.timetableSlot.findMany({ where: { schoolId, classRoomId, dayOfWeek: fromDay } });
  if (source.length === 0) return { error: "لا توجد حصص في اليوم المصدر لنسخها." };

  const teacherIds = Array.from(
    new Set(source.map((s) => s.teacherId).filter((id): id is string => Boolean(id)))
  );
  // قراءة واحدة لكل الحصص المستهدفة (الفصل نفسه + المعلمون) بدلاً من استعلام لكل حصة
  const target = await prisma.timetableSlot.findMany({
    where: {
      schoolId,
      dayOfWeek: toDay,
      OR: [
        { classRoomId },
        ...(teacherIds.length > 0 ? [{ teacherId: { in: teacherIds } }] : []),
      ],
    },
    select: { classRoomId: true, teacherId: true, period: true },
  });

  const targetPeriods = new Set(
    target.filter((t) => t.classRoomId === classRoomId).map((t) => t.period)
  );
  const busyTeacherPeriods = new Set(
    target.filter((t) => t.teacherId).map((t) => `${t.teacherId}:${t.period}`)
  );

  const toCreate: {
    schoolId: string;
    classRoomId: string;
    subjectId: string;
    teacherId: string | null;
    dayOfWeek: number;
    period: number;
    startTime: string;
    endTime: string;
  }[] = [];
  let skipped = 0;

  for (const slot of source) {
    if (targetPeriods.has(slot.period)) {
      skipped++;
      continue;
    }
    if (slot.teacherId && busyTeacherPeriods.has(`${slot.teacherId}:${slot.period}`)) {
      skipped++;
      continue;
    }
    toCreate.push({
      schoolId,
      classRoomId,
      subjectId: slot.subjectId,
      teacherId: slot.teacherId,
      dayOfWeek: toDay,
      period: slot.period,
      startTime: slot.startTime,
      endTime: slot.endTime,
    });
    targetPeriods.add(slot.period);
    if (slot.teacherId) busyTeacherPeriods.add(`${slot.teacherId}:${slot.period}`);
  }

  const copied = toCreate.length;
  if (copied > 0) {
    await prisma.timetableSlot.createMany({ data: toCreate });
  }

  await logAudit({ user, action: "نسخ", entity: "جدول دراسي", meta: `نسخ ${copied} حصة` });
  revalidatePath("/timetable");
  return {
    success: copied > 0
      ? `تم نسخ ${copied} حصة${skipped ? ` وتخطي ${skipped} لتعارضها` : ""}.`
      : "لم يتم نسخ أي حصة لوجود تعارضات.",
  };
}
