"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePlatformAdmin } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { notifyUsers } from "@/lib/notifications";
import { PLAN_MAP } from "@/lib/constants";
import { formatDate, formatMoney } from "@/lib/utils";
import type { ActionState } from "@/lib/action-state";

const DAY = 24 * 60 * 60 * 1000;

function planPrice(plan: string) {
  return PLAN_MAP[plan]?.price ?? 700;
}

function maxStudentsFor(plan: string) {
  return plan === "ENTERPRISE" ? 5000 : plan === "PRO" ? 1500 : 600;
}

function platformRedirect(formData: FormData, fallback: string): never {
  const raw = String(formData.get("redirectTo") ?? "");
  redirect(raw.startsWith("/platform") ? raw : fallback);
}

async function notifySchoolAdmins(schoolId: string, title: string, body: string, link = "/dashboard") {
  const admins = await prisma.user.findMany({
    where: { schoolId, role: "SCHOOL_ADMIN", active: true },
    select: { id: true },
  });
  await notifyUsers(admins.map((a) => a.id), schoolId, { title, body, type: "SYSTEM", link });
}

export async function approveSchoolAction(formData: FormData) {
  const user = await requirePlatformAdmin();
  const schoolId = String(formData.get("schoolId") ?? "");
  const school = await prisma.school.findUnique({ where: { id: schoolId } });
  if (!school) redirect("/platform/schools");

  if (school.status === "ACTIVE") {
    platformRedirect(formData, `/platform/schools/${schoolId}?done=already`);
  }

  const now = new Date();
  const price = planPrice(school.plan);
  const end = new Date(now.getTime() + 365 * DAY);

  await prisma.$transaction([
    prisma.school.update({
      where: { id: schoolId },
      data: {
        status: "ACTIVE",
        subscriptionStart: now,
        subscriptionEnd: end,
        maxStudents: maxStudentsFor(school.plan),
      },
    }),
    prisma.subscriptionPayment.create({
      data: {
        schoolId,
        plan: school.plan,
        amount: price,
        period: "سنوي",
        note: "تفعيل الاشتراك السنوي — موافقة إدارة المنصة",
      },
    }),
  ]);

  await notifySchoolAdmins(
    schoolId,
    "تم تفعيل حساب المدرسة",
    `تمت الموافقة على طلب تسجيل ${school.name} وتفعيل ${PLAN_MAP[school.plan]?.name ?? school.plan} حتى ${formatDate(end)}. يمكنكم الآن تسجيل الدخول والبدء بإعداد المدرسة.`
  );

  await logAudit({
    user,
    schoolId,
    action: "تفعيل مدرسة",
    entity: "مدرسة",
    entityId: schoolId,
    meta: `${school.name} — ${PLAN_MAP[school.plan]?.name ?? school.plan} — ${formatMoney(price)}`,
  });

  revalidatePath("/platform/schools");
  revalidatePath(`/platform/schools/${schoolId}`);
  revalidatePath("/platform/subscriptions");
  revalidatePath("/dashboard");
  platformRedirect(formData, `/platform/schools/${schoolId}?done=approved`);
}

export async function renewSubscriptionAction(formData: FormData) {
  const user = await requirePlatformAdmin();
  const schoolId = String(formData.get("schoolId") ?? "");
  const school = await prisma.school.findUnique({ where: { id: schoolId } });
  if (!school) redirect("/platform/schools");

  const now = new Date();
  const base = school.subscriptionEnd && school.subscriptionEnd > now ? school.subscriptionEnd : now;
  const newEnd = new Date(base.getTime() + 365 * DAY);
  const price = planPrice(school.plan);

  await prisma.$transaction([
    prisma.school.update({
      where: { id: schoolId },
      data: {
        status: "ACTIVE",
        subscriptionStart: school.subscriptionStart ?? now,
        subscriptionEnd: newEnd,
      },
    }),
    prisma.subscriptionPayment.create({
      data: {
        schoolId,
        plan: school.plan,
        amount: price,
        period: "سنوي",
        note: "تجديد الاشتراك السنوي",
      },
    }),
  ]);

  await notifySchoolAdmins(
    schoolId,
    "تم تجديد الاشتراك",
    `تم تجديد اشتراك ${school.name} (${PLAN_MAP[school.plan]?.name ?? school.plan}) حتى ${formatDate(newEnd)} بمبلغ ${formatMoney(price)}.`
  );

  await logAudit({
    user,
    schoolId,
    action: "تجديد اشتراك",
    entity: "اشتراك",
    entityId: schoolId,
    meta: `${school.name} — ${formatMoney(price)} — حتى ${formatDate(newEnd)}`,
  });

  revalidatePath("/platform/schools");
  revalidatePath(`/platform/schools/${schoolId}`);
  revalidatePath("/platform/subscriptions");
  platformRedirect(formData, `/platform/schools/${schoolId}?done=renewed`);
}

export async function changePlanAction(formData: FormData) {
  const user = await requirePlatformAdmin();
  const schoolId = String(formData.get("schoolId") ?? "");
  const plan = String(formData.get("plan") ?? "");
  if (!PLAN_MAP[plan]) redirect("/platform/schools");

  const school = await prisma.school.findUnique({ where: { id: schoolId } });
  if (!school) redirect("/platform/schools");

  await prisma.school.update({
    where: { id: schoolId },
    data: { plan, maxStudents: maxStudentsFor(plan) },
  });

  await logAudit({
    user,
    schoolId,
    action: "تغيير الباقة",
    entity: "مدرسة",
    entityId: schoolId,
    meta: `${school.name}: ${school.plan} → ${plan}`,
  });

  revalidatePath("/platform/schools");
  revalidatePath(`/platform/schools/${schoolId}`);
  revalidatePath("/platform/subscriptions");
  platformRedirect(formData, `/platform/schools/${schoolId}?done=plan`);
}

export async function suspendSchoolAction(formData: FormData) {
  const user = await requirePlatformAdmin();
  const schoolId = String(formData.get("schoolId") ?? "");
  const school = await prisma.school.findUnique({ where: { id: schoolId } });
  if (!school) redirect("/platform/schools");

  await prisma.school.update({ where: { id: schoolId }, data: { status: "SUSPENDED" } });
  await notifySchoolAdmins(
    schoolId,
    "تم إيقاف حساب المدرسة",
    `تم إيقاف حساب ${school.name} مؤقتاً من إدارة المنصة. يرجى التواصل مع إدارة المنصة لتسوية الاشتراك.`
  );
  await logAudit({
    user,
    schoolId,
    action: "إيقاف مدرسة",
    entity: "مدرسة",
    entityId: schoolId,
    meta: school.name,
  });

  revalidatePath("/platform/schools");
  revalidatePath(`/platform/schools/${schoolId}`);
  platformRedirect(formData, `/platform/schools/${schoolId}?done=suspended`);
}

export async function reactivateSchoolAction(formData: FormData) {
  const user = await requirePlatformAdmin();
  const schoolId = String(formData.get("schoolId") ?? "");
  const school = await prisma.school.findUnique({ where: { id: schoolId } });
  if (!school) redirect("/platform/schools");

  await prisma.school.update({ where: { id: schoolId }, data: { status: "ACTIVE" } });
  await notifySchoolAdmins(schoolId, "تمت إعادة تفعيل حساب المدرسة", `تمت إعادة تفعيل حساب ${school.name}. يمكنكم تسجيل الدخول الآن.`);
  await logAudit({
    user,
    schoolId,
    action: "إعادة تفعيل مدرسة",
    entity: "مدرسة",
    entityId: schoolId,
    meta: school.name,
  });

  revalidatePath("/platform/schools");
  revalidatePath(`/platform/schools/${schoolId}`);
  platformRedirect(formData, `/platform/schools/${schoolId}?done=reactivated`);
}

/** تعديل بيانات المدرسة الأساسية من إدارة المنصة. */
export async function updateSchoolAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requirePlatformAdmin();
  const schoolId = String(formData.get("schoolId") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const stage = String(formData.get("stage") ?? "").trim() || null;
  const address = String(formData.get("address") ?? "").trim() || null;
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const email = String(formData.get("email") ?? "").trim().toLowerCase() || null;

  if (!schoolId) return { error: "المدرسة غير محددة." };
  if (!name || !city) return { error: "اسم المدرسة والمدينة مطلوبان." };
  if (name.length > 120) return { error: "اسم المدرسة طويل جداً (120 حرفاً كحد أقصى)." };
  if (city.length > 80) return { error: "اسم المدينة طويل جداً (80 حرفاً كحد أقصى)." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "البريد الإلكتروني غير صالح." };
  if (phone && !/^[+\d\s().-]{6,25}$/.test(phone)) return { error: "رقم الهاتف غير صالح." };

  const school = await prisma.school.findUnique({ where: { id: schoolId }, select: { id: true, name: true } });
  if (!school) return { error: "المدرسة غير موجودة." };

  await prisma.school.update({
    where: { id: schoolId },
    data: { name, city, stage, address, phone, email },
  });

  await logAudit({
    user,
    schoolId,
    action: "تعديل بيانات مدرسة",
    entity: "مدرسة",
    entityId: schoolId,
    meta: `${school.name} → ${name} (${city})`,
  });

  revalidatePath("/platform/schools");
  revalidatePath(`/platform/schools/${schoolId}`);
  revalidatePath("/platform/subscriptions");
  revalidatePath("/dashboard");
  revalidatePath("/settings");

  return { success: "تم حفظ بيانات المدرسة بنجاح." };
}

/** حذف المدرسة وكل بياناتها نهائياً — يتطلب كتابة اسم المدرسة للتأكيد. */
export async function deleteSchoolAction(formData: FormData) {
  const user = await requirePlatformAdmin();
  const schoolId = String(formData.get("schoolId") ?? "").trim();
  const confirmName = String(formData.get("confirmName") ?? "").trim();

  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    select: { id: true, name: true },
  });
  if (!school) redirect("/platform/schools");

  if (confirmName !== school.name) {
    redirect(`/platform/schools/${schoolId}?error=delete-name`);
  }

  const schoolUsers = await prisma.user.findMany({
    where: { schoolId },
    select: { id: true },
  });
  const userIds = schoolUsers.map((u) => u.id);

  await prisma.$transaction(async (tx) => {
    // إبقاء سجل العمليات في المنصة مع فصل ارتباطه بالمدرسة المحذوفة.
    await tx.auditLog.updateMany({ where: { schoolId }, data: { schoolId: null } });
    await tx.school.delete({ where: { id: schoolId } });
    if (userIds.length > 0) {
      await tx.user.deleteMany({ where: { id: { in: userIds }, role: { not: "PLATFORM_ADMIN" } } });
    }
  });

  await logAudit({
    user,
    schoolId: null,
    action: "حذف مدرسة نهائياً",
    entity: "مدرسة",
    entityId: schoolId,
    meta: `${school.name} — حُذفت جميع بياناتها وحساباتها`,
  });

  revalidatePath("/platform/schools");
  revalidatePath("/platform/subscriptions");
  revalidatePath("/dashboard");

  redirect("/platform/schools?done=deleted");
}
