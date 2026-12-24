"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";

export async function markNotificationReadAction(formData: FormData) {
  const user = await requireSession();
  const id = String(formData.get("notificationId") ?? "");
  if (!id) return;
  await prisma.notification.updateMany({
    where: { id, userId: user.id },
    data: { read: true },
  });
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
}

export async function markAllNotificationsReadAction() {
  const user = await requireSession();
  await prisma.notification.updateMany({
    where: { userId: user.id, read: false },
    data: { read: true },
  });
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
}

export async function deleteNotificationAction(formData: FormData) {
  const user = await requireSession();
  const id = String(formData.get("notificationId") ?? "");
  if (!id) return;
  await prisma.notification.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
}
