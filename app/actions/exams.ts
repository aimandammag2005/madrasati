"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { notifyClassParents } from "@/lib/notifications";
import { EXAM_TYPES } from "@/lib/constants";
import type { ActionState } from "@/lib/action-state";

async function teacherCanAccessClass(userId: string, schoolId: string, classRoomId: string, examCreatedById?: string | null) {
  if (examCreatedById === userId) return true;
  // استعلام واحد يجلب المدرسة والفصول المسندة للمعلم بدلاً من استعلامين متتاليين
  const teacher = await prisma.teacher.findUnique({
    where: { userId },
    select: {
      schoolId: true,
      timetable: { where: { schoolId, classRoomId }, select: { id: true }, take: 1 },
    },
  });
  return Boolean(teacher && teacher.schoolId === schoolId && teacher.timetable.length > 0);
}

export async function createExamAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "TEACHER");
  const schoolId = user.schoolId!;

  const title = String(formData.get("title") ?? "").trim();
  const subjectId = String(formData.get("subjectId") ?? "");
  const classRoomId = String(formData.get("classRoomId") ?? "");
  const dateRaw = String(formData.get("date") ?? "");
  const type = String(formData.get("type") ?? "QUIZ");
  const maxScore = Number(formData.get("maxScore") ?? 100);

  if (!title || !subjectId || !classRoomId || !dateRaw) {
    return { error: "جميع الحقول المطلوبة يجب تعبئتها." };
  }
  if (!["QUIZ", "MIDTERM", "FINAL"].includes(type)) return { error: "نوع الاختبار غير صالح." };
  if (!Number.isFinite(maxScore) || maxScore <= 0 || maxScore > 1000) {
    return { error: "الدرجة الكاملة يجب أن تكون رقماً بين 1 و 1000." };
  }
  const date = new Date(`${dateRaw}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return { error: "تاريخ الاختبار غير صالح." };

  const [cls, subject] = await Promise.all([
    prisma.classRoom.findFirst({ where: { id: classRoomId, schoolId } }),
    prisma.subject.findFirst({ where: { id: subjectId, schoolId } }),
  ]);
  if (!cls || !subject) return { error: "الفصل أو المادة غير صالحة." };

  if (user.role === "TEACHER" && !(await teacherCanAccessClass(user.id, schoolId, classRoomId))) {
    return { error: "لا يمكنك إنشاء اختبار لفصل لا تدرّسه." };
  }

  const exam = await prisma.exam.create({
    data: {
      schoolId,
      title,
      subjectId,
      classRoomId,
      date,
      type,
      maxScore,
      createdById: user.id,
      createdByName: user.name,
    },
  });

  await logAudit({
    user,
    action: "إنشاء",
    entity: "اختبار",
    entityId: exam.id,
    meta: `${title} — ${EXAM_TYPES[type]}`,
  });
  revalidatePath("/exams");
  revalidatePath("/dashboard");
  redirect(`/exams/${exam.id}`);
}

export async function saveGradesAction(formData: FormData) {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "TEACHER");
  const schoolId = user.schoolId!;
  const examId = String(formData.get("examId") ?? "");

  const examData = await prisma.exam.findFirst({ where: { id: examId, schoolId } });
  if (!examData) redirect("/exams");

  if (user.role === "TEACHER" && !(await teacherCanAccessClass(user.id, schoolId, examData.classRoomId, examData.createdById))) {
    redirect(`/exams/${examId}?error=forbidden`);
  }

  const students = await prisma.student.findMany({
    where: { schoolId, classRoomId: examData.classRoomId, status: "ACTIVE" },
    select: { id: true, name: true },
  });

  // التحقق من جميع الدرجات أولاً ثم الحفظ دفعة واحدة داخل معاملة
  const upserts: { studentId: string; score: number; note: string | null }[] = [];
  const blankIds: string[] = [];
  for (const student of students) {
    const raw = String(formData.get(`score_${student.id}`) ?? "").trim();
    const note = String(formData.get(`note_${student.id}`) ?? "").trim().slice(0, 300) || null;
    if (raw === "") {
      blankIds.push(student.id);
      continue;
    }
    const score = Number(raw);
    if (!Number.isFinite(score) || score < 0 || score > examData.maxScore) {
      redirect(`/exams/${examId}?error=score&student=${encodeURIComponent(student.name)}&max=${examData.maxScore}`);
    }
    upserts.push({ studentId: student.id, score, note });
  }

  const writes: Prisma.PrismaPromise<unknown>[] = [];
  if (blankIds.length > 0) {
    writes.push(
      prisma.grade.deleteMany({ where: { schoolId, examId, studentId: { in: blankIds } } })
    );
  }
  for (const grade of upserts) {
    writes.push(
      prisma.grade.upsert({
        where: { examId_studentId: { examId, studentId: grade.studentId } },
        create: { schoolId, examId, studentId: grade.studentId, score: grade.score, note: grade.note },
        update: { score: grade.score, note: grade.note },
      })
    );
  }
  if (writes.length > 0) await prisma.$transaction(writes);
  const saved = upserts.length;

  await logAudit({ user, action: "إدخال درجات", entity: "اختبار", entityId: examId, meta: `${saved} درجة` });
  revalidatePath(`/exams/${examId}`);
  revalidatePath("/exams");
  redirect(`/exams/${examId}?saved=1`);
}

export async function publishExamAction(formData: FormData) {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "TEACHER");
  const schoolId = user.schoolId!;
  const examId = String(formData.get("examId") ?? "");

  const exam = await prisma.exam.findFirst({
    where: { id: examId, schoolId },
    include: {
      subject: true,
      classRoom: { include: { gradeLevel: true } },
      grades: true,
    },
  });
  if (!exam) redirect("/exams");

  if (user.role === "TEACHER" && !(await teacherCanAccessClass(user.id, schoolId, exam.classRoomId, exam.createdById))) {
    redirect(`/exams/${examId}?error=forbidden`);
  }
  if (exam.grades.length === 0) {
    redirect(`/exams/${examId}?error=empty`);
  }

  const wasPublished = exam.published;
  await prisma.exam.update({ where: { id: examId }, data: { published: true } });

  if (!wasPublished) {
    const classLabelText = `${exam.classRoom.gradeLevel.name} - ${exam.classRoom.name}`;
    const studentsWithAccounts = await prisma.student.findMany({
      where: { schoolId, classRoomId: exam.classRoomId, userId: { not: null } },
      select: { userId: true, name: true, id: true },
    });
    const gradesByStudent = new Map(exam.grades.map((g) => [g.studentId, g.score]));
    const studentNotifications = studentsWithAccounts.flatMap((st) => {
      if (!st.userId) return [];
      const score = gradesByStudent.get(st.id);
      return [
        {
          userId: st.userId,
          schoolId,
          title: "تم نشر نتيجة الاختبار",
          body: `${exam.title} (${exam.subject.name}): درجتك ${score ?? "—"} من ${exam.maxScore}.`,
          type: "EXAM",
          link: "/results",
        },
      ];
    });
    // إشعارات الطلاب وأولياء الأمور تُنفّذ معاً دفعة واحدة
    await Promise.all([
      studentNotifications.length > 0
        ? prisma.notification.createMany({ data: studentNotifications })
        : Promise.resolve(),
      notifyClassParents(schoolId, exam.classRoomId, {
        title: "تم نشر نتيجة الاختبار",
        body: `تم نشر نتيجة ${exam.title} — ${exam.subject.name} لـ ${classLabelText}. يمكنكم الاطلاع على الدرجات من بوابة ولي الأمر.`,
        type: "EXAM",
        link: "/results",
      }),
    ]);
    const avg = Math.round(exam.grades.reduce((s, g) => s + g.score, 0) / exam.grades.length);
    await logAudit({
      user,
      action: "نشر",
      entity: "نتيجة اختبار",
      entityId: examId,
      meta: `${exam.title} — ${classLabelText} — متوسط ${avg}/${exam.maxScore}`,
    });
  }

  revalidatePath(`/exams/${examId}`);
  revalidatePath("/exams");
  revalidatePath("/results");
  redirect(`/exams/${examId}?published=1`);
}

export async function deleteExamAction(formData: FormData) {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "TEACHER");
  const schoolId = user.schoolId!;
  const examId = String(formData.get("examId") ?? "");
  const exam = await prisma.exam.findFirst({ where: { id: examId, schoolId } });
  if (!exam) redirect("/exams");

  if (user.role === "TEACHER" && exam.createdById !== user.id) {
    redirect(`/exams/${examId}?error=forbidden`);
  }

  await prisma.exam.delete({ where: { id: examId } });
  await logAudit({ user, action: "حذف", entity: "اختبار", entityId: examId, meta: exam.title });
  revalidatePath("/exams");
  revalidatePath("/results");
  redirect("/exams?deleted=1");
}
