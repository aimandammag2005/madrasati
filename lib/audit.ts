import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";

type AuditInput = {
  user?: Pick<SessionUser, "id" | "name" | "schoolId"> | null;
  schoolId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  meta?: string | null;
  ip?: string | null;
};

export async function logAudit(input: AuditInput) {
  try {
    await prisma.auditLog.create({
      data: {
        schoolId: input.schoolId ?? input.user?.schoolId ?? null,
        userId: input.user?.id ?? null,
        userName: input.user?.name ?? "النظام",
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? null,
        meta: input.meta ?? null,
        ip: input.ip ?? null,
      },
    });
  } catch (error) {
    console.error("audit log failed", error);
  }
}
