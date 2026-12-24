import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

/**
 * إنشاء (أو تحديث) حساب مدير المنصة PLATFORM_ADMIN دون أي بيانات تجريبية.
 *
 * الاستخدام:
 *   npm run create-admin -- email@example.com "StrongPass#2026" "اسم المدير"
 * أو عبر متغيرات البيئة:
 *   PLATFORM_ADMIN_EMAIL=... PLATFORM_ADMIN_PASSWORD=... PLATFORM_ADMIN_NAME=... npm run create-admin
 */

const prisma = new PrismaClient();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function main() {
  const args = process.argv.slice(2);
  const email = (args[0] ?? process.env.PLATFORM_ADMIN_EMAIL ?? "").trim().toLowerCase();
  const password = args[1] ?? process.env.PLATFORM_ADMIN_PASSWORD ?? "";
  const name = (args[2] ?? process.env.PLATFORM_ADMIN_NAME ?? "مدير المنصة").trim() || "مدير المنصة";

  if (!EMAIL_RE.test(email)) {
    console.error("خطأ: البريد الإلكتروني غير صالح.");
    process.exitCode = 1;
    return;
  }
  if (password.length < 8) {
    console.error("خطأ: كلمة المرور يجب أن تكون 8 أحرف على الأقل.");
    process.exitCode = 1;
    return;
  }
  if (password.length > 128) {
    console.error("خطأ: كلمة المرور طويلة جداً (128 حرفاً كحد أقصى).");
    process.exitCode = 1;
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });

  if (existing) {
    await prisma.user.update({
      where: { email },
      data: { name, passwordHash, role: "PLATFORM_ADMIN", active: true, schoolId: null },
    });
    console.log(`تم تحديث حساب مدير المنصة: ${email}`);
  } else {
    await prisma.user.create({
      data: { name, email, passwordHash, role: "PLATFORM_ADMIN", active: true },
    });
    console.log(`تم إنشاء حساب مدير المنصة: ${email}`);
  }
}

main()
  .catch((error) => {
    console.error("فشل إنشاء الحساب:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
