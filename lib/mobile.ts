import { NextResponse } from "next/server";
import { getSessionUserFromRequest, type SessionUser } from "@/lib/auth";

export function mobileJson(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function mobileError(message: string, status = 400, extraHeaders?: Record<string, string>) {
  return NextResponse.json(
    { error: message },
    { status, headers: { "Cache-Control": "no-store", ...extraHeaders } }
  );
}

export type MobileAuthResult =
  | { user: SessionUser; response: null }
  | { user: null; response: NextResponse };

/**
 * يتحقق من رمز Bearer الخاص بتطبيق الجوال ويتأكد من أن الحساب والمدرسة نشطان.
 */
export async function getMobileUser(request: Request): Promise<MobileAuthResult> {
  const user = await getSessionUserFromRequest(request);
  if (!user) {
    return { user: null, response: mobileError("انتهت الجلسة أو الرمز غير صالح. يرجى تسجيل الدخول مجدداً.", 401) };
  }
  if (user.role !== "PLATFORM_ADMIN") {
    if (!user.schoolId) {
      return { user: null, response: mobileError("الحساب غير مرتبط بمدرسة.", 403) };
    }
    if (user.schoolStatus !== "ACTIVE") {
      return { user: null, response: mobileError("اشتراك المدرسة غير نشط حالياً. تواصل مع إدارة المدرسة.", 403) };
    }
  }
  return { user, response: null };
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function str(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}
