"use server";

import { headers } from "next/headers";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { notifyUsers } from "@/lib/notifications";
import { PLANS } from "@/lib/constants";
import {
  checkRegisterAllowed,
  formatRetryAfter,
  getClientIp,
  recordRegisterAttempt,
} from "@/lib/rate-limit";

export type RegisterState = { error?: string; success?: boolean } | null;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function registerSchoolAction(
  _prev: RegisterState,
  formData: FormData
): Promise<RegisterState> {
  const ip = getClientIp(headers());
  const limit = checkRegisterAllowed(ip);
  if (!limit.allowed) {
    return {
      error: `تم استلام عدد كبير من طلبات التسجيل من جهازك. يرجى المحاولة مجدداً بعد ${formatRetryAfter(limit.retryAfterSec)}.`,
    };
  }
  recordRegisterAttempt(ip);

  const schoolName = String(formData.get("schoolName") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const stage = String(formData.get("stage") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const schoolPhone = String(formData.get("schoolPhone") ?? "").trim();
  const schoolEmail = String(formData.get("schoolEmail") ?? "").trim().toLowerCase();
  const adminName = String(formData.get("adminName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const phone = String(formData.get("phone") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const planInput = String(formData.get("plan") ?? "PRO").toUpperCase();
  const plan = PLANS.some((p) => p.code === planInput) ? planInput : "PRO";

  if (!schoolName || !city || !adminName || !email || !password) {
    return { error: "يرجى تعبئة جميع الحقول المطلوبة." };
  }
  if (
    schoolName.length > 120 ||
    city.length > 60 ||
    adminName.length > 80 ||
    email.length > 254 ||
    stage.length > 40 ||
    address.length > 200 ||
    schoolPhone.length > 30 ||
    phone.length > 30 ||
    schoolEmail.length > 254
  ) {
    return { error: "بعض الحقول أطول من الحد المسموح به." };
  }
  if (password.length < 6) {
    return { error: "كلمة المرور يجب أن تكون 6 أحرف على الأقل." };
  }
  if (password.length > 128) {
    return { error: "كلمة المرور طويلة جداً (128 حرفاً كحد أقصى)." };
  }
  if (!EMAIL_RE.test(email)) {
    return { error: "البريد الإلكتروني لمدير المدرسة غير صالح." };
  }
  if (schoolEmail && !EMAIL_RE.test(schoolEmail)) {
    return { error: "البريد الإلكتروني للمدرسة غير صالح." };
  }

  const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (exists) {
    return { error: "هذا البريد الإلكتروني مستخدم بالفعل. جرّب بريداً آخر أو سجّل الدخول." };
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const maxStudents = plan === "ENTERPRISE" ? 5000 : plan === "PRO" ? 1500 : 600;

  const school = await prisma.$transaction(async (tx) => {
    const created = await tx.school.create({
      data: {
        name: schoolName,
        city,
        stage: stage || null,
        address: address || null,
        phone: schoolPhone || null,
        email: schoolEmail || null,
        status: "PENDING",
        plan,
        maxStudents,
        settings: JSON.stringify({
          smsEnabled: false,
          whatsappEnabled: false,
          emailEnabled: true,
          attendanceNotif: true,
          gradeNotif: true,
          homeworkNotif: true,
          feeReminderDays: 3,
        }),
      },
    });

    await tx.user.create({
      data: {
        name: adminName,
        email,
        passwordHash,
        role: "SCHOOL_ADMIN",
        phone: phone || null,
        schoolId: created.id,
      },
    });

    return created;
  });

  const platformAdmins = await prisma.user.findMany({
    where: { role: "PLATFORM_ADMIN", active: true },
    select: { id: true },
  });
  await notifyUsers(
    platformAdmins.map((u) => u.id),
    null,
    {
      title: "طلب تسجيل مدرسة جديد",
      body: `قدمت ${schoolName} (${city}) طلب انضمام إلى الباقة ${PLANS.find((p) => p.code === plan)?.name ?? plan}.`,
      type: "SYSTEM",
      link: `/platform/schools/${school.id}`,
    }
  );

  await prisma.auditLog.create({
    data: {
      schoolId: school.id,
      userName: adminName,
      action: "طلب تسجيل مدرسة",
      entity: "مدرسة",
      entityId: school.id,
      meta: `${schoolName} — ${city} — ${plan}`,
      ip,
    },
  });

  return { success: true };
}
