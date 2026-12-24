import { prisma } from "@/lib/prisma";
import { signToken, SESSION_TTL_SECONDS, verifyPassword } from "@/lib/auth";
import { mobileError, mobileJson, readJsonBody, str } from "@/lib/mobile";
import { logAudit } from "@/lib/audit";
import { ROLE_LABELS } from "@/lib/constants";
import {
  checkLoginAllowed,
  clearLoginFailures,
  formatRetryAfter,
  getClientIp,
  recordLoginFailure,
} from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16 * 1024;

/**
 * POST /api/mobile/login
 * Body: { email, password }
 * يعيد: { token, expiresIn, user }
 */
export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return mobileError("حجم الطلب كبير جداً.", 413);
  }

  const body = await readJsonBody(request);
  const email = str(body.email).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || !password) {
    return mobileError("البريد الإلكتروني وكلمة المرور مطلوبان.", 400);
  }
  if (email.length > 254 || password.length > 200) {
    return mobileError("بيانات الدخول غير صحيحة.", 401);
  }

  const ip = getClientIp(request.headers);
  const limit = checkLoginAllowed(ip, email);
  if (!limit.allowed) {
    return mobileError(
      `تم إيقاف المحاولات مؤقتاً بسبب تكرار بيانات دخول خاطئة. حاول مجدداً بعد ${formatRetryAfter(limit.retryAfterSec)}.`,
      429,
      { "Retry-After": String(limit.retryAfterSec) }
    );
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      phone: true,
      active: true,
      schoolId: true,
      passwordHash: true,
      school: { select: { name: true, status: true, plan: true } },
    },
  });

  const ok = await verifyPassword(password, user?.passwordHash);
  if (!user || !ok) {
    recordLoginFailure(ip, email);
    return mobileError("بيانات الدخول غير صحيحة.", 401);
  }

  if (!user.active) {
    return mobileError("الحساب موقوف. يرجى التواصل مع إدارة المدرسة.", 403);
  }

  if (user.role !== "PLATFORM_ADMIN") {
    if (!user.school) {
      return mobileError("الحساب غير مرتبط بمدرسة.", 403);
    }
    if (user.school.status === "SUSPENDED") {
      return mobileError("تم إيقاف المدرسة مؤقتاً. تواصل مع إدارة المنصة.", 403);
    }
    if (user.school.status === "PENDING") {
      return mobileError("لم يتم تفعيل اشتراك المدرسة بعد. تواصل مع إدارة المنصة.", 403);
    }
  }

  clearLoginFailures(ip, email);
  const token = await signToken(user.id, user.passwordHash);

  await logAudit({
    user: { id: user.id, name: user.name, schoolId: user.schoolId },
    schoolId: user.schoolId,
    action: "تسجيل دخول",
    entity: "تطبيق الجوال",
    entityId: user.id,
    meta: `تسجيل دخول عبر تطبيق الجوال (${ROLE_LABELS[user.role] ?? user.role})`,
    ip,
  });

  return mobileJson({
    token,
    expiresIn: SESSION_TTL_SECONDS,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      roleLabel: ROLE_LABELS[user.role] ?? user.role,
      phone: user.phone,
      schoolId: user.schoolId,
      schoolName: user.school?.name ?? null,
      schoolPlan: user.school?.plan ?? null,
    },
  });
}
