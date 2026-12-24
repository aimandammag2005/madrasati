"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
  createSessionCookie,
  destroySessionCookie,
  getSession,
  safeNextPath,
  verifyPassword,
} from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import {
  checkLoginAllowed,
  clearLoginFailures,
  formatRetryAfter,
  getClientIp,
  recordLoginFailure,
} from "@/lib/rate-limit";

export type AuthState = { error?: string } | null;

const INVALID_CREDENTIALS = "بيانات الدخول غير صحيحة. تحقق من البريد وكلمة المرور.";

export async function loginAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = safeNextPath(formData.get("next"));

  if (!email || !password) {
    return { error: "يرجى إدخال البريد الإلكتروني وكلمة المرور." };
  }
  if (email.length > 254 || password.length > 200) {
    return { error: INVALID_CREDENTIALS };
  }

  const ip = getClientIp(headers());
  const limit = checkLoginAllowed(ip, email);
  if (!limit.allowed) {
    return {
      error: `تم إيقاف المحاولات مؤقتاً بسبب تكرار بيانات دخول خاطئة. حاول مجدداً بعد ${formatRetryAfter(limit.retryAfterSec)}.`,
    };
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      schoolId: true,
      active: true,
      passwordHash: true,
      school: { select: { status: true } },
    },
  });

  // التحقق من كلمة المرور يتم دائماً (حتى لو لم يوجد الحساب) لتوحيد زمن الاستجابة
  const valid = await verifyPassword(password, user?.passwordHash);
  if (!user || !valid) {
    recordLoginFailure(ip, email);
    return { error: INVALID_CREDENTIALS };
  }

  if (!user.active) {
    return { error: "هذا الحساب موقوف. يرجى التواصل مع إدارة المنصة." };
  }

  if (user.role !== "PLATFORM_ADMIN" && user.school?.status === "SUSPENDED") {
    return { error: "حساب المدرسة موقوف حالياً. يرجى التواصل مع إدارة المنصة." };
  }

  if (user.role !== "PLATFORM_ADMIN" && user.school?.status === "PENDING") {
    return { error: "طلب تسجيل المدرسة ما زال بانتظار موافقة إدارة المنصة." };
  }

  clearLoginFailures(ip, email);
  await createSessionCookie(user.id, user.passwordHash);
  await logAudit({
    user: { id: user.id, name: user.name, schoolId: user.schoolId },
    action: "تسجيل دخول",
    entity: "جلسة",
    ip,
  });

  redirect(next);
}

export async function logoutAction() {
  const session = await getSession();
  if (session) {
    await logAudit({
      user: { id: session.id, name: session.name, schoolId: session.schoolId },
      action: "تسجيل خروج",
      entity: "جلسة",
    });
  }
  destroySessionCookie();
  redirect("/login");
}
