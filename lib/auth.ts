import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { createHash } from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

const COOKIE_NAME = "madrasati_session";
const TOKEN_ISSUER = "madrasati";
const TOKEN_AUDIENCE = "madrasati-app";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 أيام

// قيم سرّية ضعيفة/افتراضية يجب ألا تُستخدم في الإنتاج
const WEAK_SECRETS = new Set([
  "madrasati-dev-secret-change-me",
  "change-me-to-a-long-random-string",
]);

function resolveAuthSecret(): string {
  const raw = (process.env.AUTH_SECRET ?? "").trim();
  const strong = raw.length >= 32 && !WEAK_SECRETS.has(raw);
  if (strong) return raw;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "AUTH_SECRET must be set to a unique random value of at least 32 characters in production."
    );
  }
  console.warn("[auth] تحذير: AUTH_SECRET غير مضبوط بقيمة قوية. استخدم سراً عشوائياً طويلاً في الإنتاج.");
  return raw || "madrasati-dev-secret-change-me";
}

const secret = new TextEncoder().encode(resolveAuthSecret());

// بصمة كلمة المرور تُضمَّن في الرمز لإبطال الجلسات القديمة تلقائياً عند تغيير كلمة المرور
function passwordFingerprint(passwordHash: string) {
  return createHash("sha256").update(passwordHash).digest("base64url").slice(0, 16);
}

// تجزئة وهمية صالحة تُستخدم عند عدم وجود المستخدم لتوحيد زمن الاستجابة ومنع تعداد الحسابات
const DUMMY_PASSWORD_HASH =
  "$2a$10$tCDg5YUZ57GxIsLLFmkDgeO/HXcBnqJatNvL.e3kwNx5eX1Pi9AWm";

export async function verifyPassword(password: string, passwordHash: string | null | undefined) {
  const target = passwordHash && passwordHash.length === 60 ? passwordHash : DUMMY_PASSWORD_HASH;
  const ok = await bcrypt.compare(password, target);
  return Boolean(passwordHash) && ok;
}

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  schoolId: string | null;
  schoolName: string | null;
  schoolStatus: string | null;
  schoolPlan: string | null;
  active: boolean;
  phone: string | null;
};

export async function signToken(userId: string, passwordHash: string) {
  return new SignJWT({ sub: userId, pv: passwordFingerprint(passwordHash) })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(TOKEN_ISSUER)
    .setAudience(TOKEN_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secret);
}

export async function verifyToken(token: string) {
  if (!token || token.length > 4096) return null;
  try {
    const { payload } = await jwtVerify(token, secret, {
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
      algorithms: ["HS256"],
    });
    return payload;
  } catch {
    return null;
  }
}

function useSecureCookies() {
  if (process.env.COOKIE_SECURE === "false") return false;
  if (process.env.COOKIE_SECURE === "true") return true;
  return process.env.NODE_ENV === "production";
}

export async function createSessionCookie(userId: string, passwordHash: string) {
  const token = await signToken(userId, passwordHash);
  cookies().set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: useSecureCookies(),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function destroySessionCookie() {
  cookies().set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: useSecureCookies(),
    path: "/",
    maxAge: 0,
  });
}

/** يعيد مسار إعادة توجيه داخلي آمن فقط (يمنع Open Redirect). */
export function safeNextPath(value: unknown, fallback = "/dashboard") {
  if (typeof value !== "string") return fallback;
  const path = value.trim();
  if (!path || path.length > 512) return fallback;
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(path)) return fallback;
  if (path === "/login" || path.startsWith("/login?") || path.startsWith("/login/")) return fallback;
  return path;
}

export async function getSession(): Promise<SessionUser | null> {
  const token = cookies().get(COOKIE_NAME)?.value;
  if (!token) return null;
  return getSessionFromToken(token);
}

export async function getSessionFromToken(token: string): Promise<SessionUser | null> {
  const payload = await verifyToken(token);
  if (!payload?.sub || typeof payload.sub !== "string") return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      schoolId: true,
      active: true,
      phone: true,
      passwordHash: true,
      school: { select: { name: true, status: true, plan: true } },
    },
  });
  if (!user || !user.active) return null;
  // إبطال الرموز القديمة بعد تغيير كلمة المرور أو إذا كان الرمز لا يحمل البصمة
  if (typeof payload.pv !== "string" || payload.pv !== passwordFingerprint(user.passwordHash)) return null;
  if (user.role !== "PLATFORM_ADMIN" && user.school?.status === "SUSPENDED") return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    schoolId: user.schoolId,
    schoolName: user.school?.name ?? null,
    schoolStatus: user.school?.status ?? null,
    schoolPlan: user.school?.plan ?? null,
    active: user.active,
    phone: user.phone,
  };
}

export const getCachedSession = cache(getSession);

export async function requireSession() {
  const session = await getCachedSession();
  if (!session) redirect("/login");
  return session;
}

export async function requireRole(...roles: string[]) {
  const session = await requireSession();
  if (!roles.includes(session.role)) redirect("/dashboard");
  return session;
}

export async function requireSchoolRole(...roles: string[]) {
  const session = await requireRole(...roles);
  if (!session.schoolId) redirect("/dashboard");
  return { ...session, schoolId: session.schoolId };
}

export async function requirePlatformAdmin() {
  return requireRole("PLATFORM_ADMIN");
}

export async function getSessionUserFromRequest(request: Request) {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return null;
  return getSessionFromToken(header.slice(7).trim());
}

export { COOKIE_NAME };
