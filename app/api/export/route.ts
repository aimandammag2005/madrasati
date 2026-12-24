import { NextResponse } from "next/server";
import { getSession, getSessionUserFromRequest, type SessionUser } from "@/lib/auth";
import { buildExportTable } from "@/lib/reports";
import { buildCsv } from "@/lib/utils";

export const dynamic = "force-dynamic";

async function resolveUser(request: Request): Promise<SessionUser | null> {
  const bearer = await getSessionUserFromRequest(request);
  if (bearer) return bearer;
  return getSession();
}

export async function GET(request: Request) {
  const user = await resolveUser(request);
  if (!user) {
    return NextResponse.json({ error: "يجب تسجيل الدخول لتصدير البيانات." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const type = (searchParams.get("type") ?? "").trim();
  if (!type) {
    return NextResponse.json({ error: "نوع التقرير مطلوب (type)." }, { status: 400 });
  }

  if (user.role !== "PLATFORM_ADMIN" && !user.schoolId) {
    return NextResponse.json({ error: "لا يوجد ارتباط بمدرسة لهذا الحساب." }, { status: 403 });
  }

  try {
    const table = await buildExportTable(user, type);
    const csv = buildCsv(table.headers, table.rows);
    const stamp = new Date().toISOString().slice(0, 10);
    const filename = `madrasati-${table.filename}-${stamp}.csv`;
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "UNKNOWN";
    if (message === "FORBIDDEN") {
      return NextResponse.json({ error: "ليست لديك صلاحية لتصدير هذا التقرير." }, { status: 403 });
    }
    if (message === "UNKNOWN_REPORT") {
      return NextResponse.json({ error: "نوع تقرير غير معروف." }, { status: 404 });
    }
    console.error("export error", error);
    return NextResponse.json({ error: "تعذّر إنشاء ملف التصدير." }, { status: 500 });
  }
}
