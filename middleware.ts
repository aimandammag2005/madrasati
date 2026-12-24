import { NextResponse, type NextRequest } from "next/server";

const COOKIE_NAME = "madrasati_session";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/students",
  "/teachers",
  "/academics",
  "/timetable",
  "/attendance",
  "/exams",
  "/homework",
  "/fees",
  "/invoices",
  "/expenses",
  "/notifications",
  "/announcements",
  "/reports",
  "/settings",
  "/audit",
  "/profile",
  "/children",
  "/results",
  "/platform",
];

function withTransportHeaders(request: NextRequest, response: NextResponse) {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const protocol = forwardedProto ? forwardedProto.split(",")[0].trim() : request.nextUrl.protocol.replace(":", "");
  if (protocol === "https") {
    response.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  return response;
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isProtected) {
    const token = request.cookies.get(COOKIE_NAME)?.value;
    if (!token) {
      const loginUrl = new URL("/login", request.url);
      const nextPath = `${pathname}${search}`;
      loginUrl.searchParams.set("next", nextPath.length > 400 ? pathname : nextPath);
      return withTransportHeaders(request, NextResponse.redirect(loginUrl));
    }
  }

  // ملاحظة: التحقق من صلاحية الجلسة يتم في الصفحات/الإجراءات عبر قاعدة البيانات
  // (وليس هنا) لتجنب إعادة التوجيه الخاطئة أو حلقات التوجيه عند انتهاء الجلسة.
  return withTransportHeaders(request, NextResponse.next());
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)"],
};
