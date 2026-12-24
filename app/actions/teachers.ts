"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import type { ActionState } from "@/lib/action-state";

export async function createTeacherAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireSchoolRole("SCHOOL_ADMIN");
  const schoolId = user.schoolId!;

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const password = String(formData.get("password") ?? "").trim();
  const subjectId = String(formData.get("subjectId") ?? "").trim() || null;
  const qualification = String(formData.get("qualification") ?? "").trim() || null;
  const salaryRaw = String(formData.get("salary") ?? "").trim();
  const salary = salaryRaw ? Number(salaryRaw) : null;
  const hireDateRaw = String(formData.get("hireDate") ?? "").trim();
  const hireDate = hireDateRaw ? new Date(hireDateRaw) : null;
  let employeeNo = String(formData.get("employeeNo") ?? "").trim();

  if (!name || !email) return { error: "اسم المعلم والبريد الإلكتروني مطلوبان." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "البريد الإلكتروني غير صالح." };
  if (password.length < 6) return { error: "كلمة المرور يجب أن تكون 6 أحرف على الأقل." };
  if (password.length > 128) return { error: "كلمة المرور طويلة جداً (128 حرفاً كحد أقصى)." };
  if (salary !== null && (Number.isNaN(salary) || salary < 0)) return { error: "الراتب غير صالح." };

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return { error: "البريد الإلكتروني مستخدم بالفعل." };

  if (subjectId) {
    const subject = await prisma.subject.findFirst({ where: { id: subjectId, schoolId } });
    if (!subject) return { error: "المادة الدراسية غير صالحة." };
  }

  if (!employeeNo) {
    const count = await prisma.teacher.count({ where: { schoolId } });
    let candidate = `T-${101 + count}`;
    let suffix = 1;
    while (await prisma.teacher.findUnique({ where: { schoolId_employeeNo: { schoolId, employeeNo: candidate } } })) {
      candidate = `T-${101 + count + suffix}`;
      suffix++;
    }
    employeeNo = candidate;
  } else {
    const dup = await prisma.teacher.findUnique({ where: { schoolId_employeeNo: { schoolId, employeeNo } } });
    if (dup) return { error: "الرقم الوظيفي مستخدم بالفعل." };
  }

  const passwordHash = await bcrypt.hash(password, 10);

  try {
    await prisma.$transaction(async (tx) => {
      const account = await tx.user.create({
        data: { name, email, phone, role: "TEACHER", schoolId, passwordHash },
      });
      await tx.teacher.create({
        data: {
          schoolId,
          userId: account.id,
          employeeNo,
          subjectId,
          qualification,
          phone,
          salary,
          hireDate: hireDate && !Number.isNaN(hireDate.getTime()) ? hireDate : null,
        },
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "البيانات مكررة: تحقق من البريد الإلكتروني أو الرقم الوظيفي." };
    }
    console.error(error);
    return { error: "تعذر إضافة المعلم. حاول مرة أخرى." };
  }

  await logAudit({ user, action: "إنشاء", entity: "معلم", meta: `${name} (${employeeNo})` });
  revalidatePath("/teachers");
  revalidatePath("/dashboard");
  redirect("/teachers?created=1");
}

export async function deleteTeacherAction(formData: FormData) {
  const user = await requireSchoolRole("SCHOOL_ADMIN");
  const schoolId = user.schoolId!;
  const id = String(formData.get("teacherId") ?? "");
  const teacher = await prisma.teacher.findFirst({ where: { id, schoolId }, include: { user: true } });
  if (!teacher) redirect("/teachers");

  await prisma.user.delete({ where: { id: teacher.userId } });
  await logAudit({ user, action: "حذف", entity: "معلم", entityId: id, meta: teacher.user.name });
  revalidatePath("/teachers");
  revalidatePath("/dashboard");
  redirect("/teachers?deleted=1");
}
