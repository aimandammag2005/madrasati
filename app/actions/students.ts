"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import type { ActionState } from "@/lib/action-state";

function parseDate(value: FormDataEntryValue | null) {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function createStudentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "ACCOUNTANT");
  const schoolId = user.schoolId!;

  const name = String(formData.get("name") ?? "").trim();
  const gender = String(formData.get("gender") ?? "M");
  const classRoomId = String(formData.get("classRoomId") ?? "").trim() || null;
  const parentId = String(formData.get("parentId") ?? "").trim() || null;
  const guardianName = String(formData.get("guardianName") ?? "").trim() || null;
  const guardianPhone = String(formData.get("guardianPhone") ?? "").trim() || null;
  const address = String(formData.get("address") ?? "").trim() || null;
  const birthDate = parseDate(formData.get("birthDate"));
  const portalEmail = String(formData.get("portalEmail") ?? "").trim().toLowerCase();
  const portalPassword = String(formData.get("portalPassword") ?? "").trim();

  if (!name) return { error: "اسم الطالب مطلوب." };

  if (classRoomId) {
    const cls = await prisma.classRoom.findFirst({ where: { id: classRoomId, schoolId } });
    if (!cls) return { error: "الفصل الدراسي المختار غير صالح." };
  }
  if (parentId) {
    const parent = await prisma.parent.findFirst({ where: { id: parentId, schoolId } });
    if (!parent) return { error: "ولي الأمر المختار غير صالح." };
  }

  let portalUserId: string | null = null;
  if (portalEmail) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(portalEmail)) {
      return { error: "البريد الإلكتروني لبوابة الطالب غير صالح." };
    }
    if (portalPassword.length < 6) {
      return { error: "كلمة مرور بوابة الطالب يجب أن تكون 6 أحرف على الأقل." };
    }
    if (portalPassword.length > 128) {
      return { error: "كلمة مرور بوابة الطالب طويلة جداً (128 حرفاً كحد أقصى)." };
    }
    const exists = await prisma.user.findUnique({ where: { email: portalEmail } });
    if (exists) return { error: "البريد الإلكتروني لبوابة الطالب مستخدم بالفعل." };
  }

  const count = await prisma.student.count({ where: { schoolId } });
  let studentNo = String(formData.get("studentNo") ?? "").trim();
  if (!studentNo) {
    let candidate = `ST-${1001 + count}`;
    let suffix = 1;
    while (await prisma.student.findUnique({ where: { schoolId_studentNo: { schoolId, studentNo: candidate } } })) {
      candidate = `ST-${1001 + count + suffix}`;
      suffix++;
    }
    studentNo = candidate;
  } else {
    const dup = await prisma.student.findUnique({ where: { schoolId_studentNo: { schoolId, studentNo } } });
    if (dup) return { error: "رقم الطالب مستخدم بالفعل في هذه المدرسة." };
  }

  try {
    const student = await prisma.$transaction(async (tx) => {
      if (portalEmail) {
        const portalUser = await tx.user.create({
          data: {
            name,
            email: portalEmail,
            passwordHash: await bcrypt.hash(portalPassword, 10),
            role: "STUDENT",
            schoolId,
          },
        });
        portalUserId = portalUser.id;
      }
      return tx.student.create({
        data: {
          schoolId,
          userId: portalUserId,
          studentNo,
          name,
          gender: gender === "F" ? "F" : "M",
          birthDate,
          classRoomId,
          parentId,
          guardianName,
          guardianPhone,
          address,
          status: "ACTIVE",
        },
      });
    });

    await logAudit({
      user,
      action: "إنشاء",
      entity: "طالب",
      entityId: student.id,
      meta: `${name} (${studentNo})`,
    });
    revalidatePath("/students");
    revalidatePath("/dashboard");
    redirect(`/students/${student.id}`);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    console.error(error);
    return { error: "تعذر حفظ بيانات الطالب. تحقق من البيانات وحاول مرة أخرى." };
  }
}

export async function updateStudentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireSchoolRole("SCHOOL_ADMIN");
  const schoolId = user.schoolId!;
  const id = String(formData.get("studentId") ?? "");
  const existing = await prisma.student.findFirst({ where: { id, schoolId } });
  if (!existing) return { error: "الطالب غير موجود." };

  const name = String(formData.get("name") ?? "").trim();
  const studentNo = String(formData.get("studentNo") ?? "").trim();
  const gender = String(formData.get("gender") ?? "M");
  const classRoomId = String(formData.get("classRoomId") ?? "").trim() || null;
  const parentId = String(formData.get("parentId") ?? "").trim() || null;
  const status = String(formData.get("status") ?? "ACTIVE");
  const guardianName = String(formData.get("guardianName") ?? "").trim() || null;
  const guardianPhone = String(formData.get("guardianPhone") ?? "").trim() || null;
  const address = String(formData.get("address") ?? "").trim() || null;
  const birthDate = parseDate(formData.get("birthDate"));

  if (!name || !studentNo) return { error: "الاسم ورقم الطالب مطلوبان." };
  if (!["ACTIVE", "INACTIVE", "GRADUATED"].includes(status)) return { error: "حالة الطالب غير صالحة." };

  if (studentNo !== existing.studentNo) {
    const dup = await prisma.student.findUnique({ where: { schoolId_studentNo: { schoolId, studentNo } } });
    if (dup) return { error: "رقم الطالب مستخدم بالفعل." };
  }
  if (classRoomId) {
    const cls = await prisma.classRoom.findFirst({ where: { id: classRoomId, schoolId } });
    if (!cls) return { error: "الفصل الدراسي غير صالح." };
  }
  if (parentId) {
    const parent = await prisma.parent.findFirst({ where: { id: parentId, schoolId } });
    if (!parent) return { error: "ولي الأمر غير صالح." };
  }

  await prisma.student.update({
    where: { id },
    data: {
      name,
      studentNo,
      gender: gender === "F" ? "F" : "M",
      classRoomId,
      parentId,
      status,
      guardianName,
      guardianPhone,
      address,
      birthDate,
    },
  });

  await logAudit({ user, action: "تعديل", entity: "طالب", entityId: id, meta: `${name} (${studentNo})` });
  revalidatePath(`/students/${id}`);
  revalidatePath("/students");
  return { success: "تم تحديث بيانات الطالب بنجاح." };
}

export async function deleteStudentAction(formData: FormData) {
  const user = await requireSchoolRole("SCHOOL_ADMIN");
  const schoolId = user.schoolId!;
  const id = String(formData.get("studentId") ?? "");
  const student = await prisma.student.findFirst({ where: { id, schoolId } });
  if (!student) redirect("/students");

  await prisma.$transaction(async (tx) => {
    await tx.student.delete({ where: { id: student.id } });
    if (student.userId) {
      await tx.user.delete({ where: { id: student.userId } }).catch(() => undefined);
    }
  });

  await logAudit({ user, action: "حذف", entity: "طالب", entityId: id, meta: student.name });
  revalidatePath("/students");
  revalidatePath("/dashboard");
  redirect("/students");
}

export async function createParentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "ACCOUNTANT");
  const schoolId = user.schoolId!;
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const relation = String(formData.get("relation") ?? "الأب").trim() || null;
  const password = String(formData.get("password") ?? "").trim();

  if (!name || !email) return { error: "اسم ولي الأمر والبريد الإلكتروني مطلوبان." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "البريد الإلكتروني غير صالح." };
  if (password.length < 6) return { error: "كلمة المرور يجب أن تكون 6 أحرف على الأقل." };
  if (password.length > 128) return { error: "كلمة المرور طويلة جداً (128 حرفاً كحد أقصى)." };

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return { error: "البريد الإلكتروني مستخدم بالفعل." };

  await prisma.$transaction(async (tx) => {
    const account = await tx.user.create({
      data: {
        name,
        email,
        phone,
        role: "PARENT",
        schoolId,
        passwordHash: await bcrypt.hash(password, 10),
      },
    });
    await tx.parent.create({ data: { schoolId, userId: account.id, name, phone, relation } });
  });

  await logAudit({ user, action: "إنشاء", entity: "ولي أمر", meta: `${name} (${email})` });
  revalidatePath("/students/new");
  return { success: `تم إنشاء حساب ولي الأمر ${name}. يمكنه الدخول بالبريد ${email} وكلمة المرور المحددة.` };
}
