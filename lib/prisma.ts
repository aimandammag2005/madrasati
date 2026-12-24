import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// نسخة واحدة من PrismaClient لكل عملية (حتى في الإنتاج) لتفادي استنزاف الاتصالات
// عند تعدد حِزم الخادم (Server Actions / Route Handlers / RSC).
export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    errorFormat: "minimal",
  });

globalForPrisma.prisma = prisma;
