import { prisma } from "@/lib/prisma";
import { getMobileUser, mobileError, mobileJson, readJsonBody, str } from "@/lib/mobile";
import { NOTIFICATION_TYPES } from "@/lib/constants";

export const dynamic = "force-dynamic";

/**
 * GET /api/mobile/notifications?unread=1&type=FEE&take=50
 */
export async function GET(request: Request) {
  const auth = await getMobileUser(request);
  if (!auth.user) return auth.response;
  const userId = auth.user.id;
  const { searchParams } = new URL(request.url);
  const onlyUnread = searchParams.get("unread") === "1" || searchParams.get("unread") === "true";
  const type = searchParams.get("type") ?? "";
  const take = Math.min(Math.max(Number(searchParams.get("take") ?? 50) || 50, 1), 100);

  const where = {
    userId,
    ...(onlyUnread ? { read: false } : {}),
    ...(type && NOTIFICATION_TYPES[type] ? { type } : {}),
  };

  const [notifications, unread, total] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { createdAt: "desc" }, take }),
    prisma.notification.count({ where: { userId, read: false } }),
    prisma.notification.count({ where: { userId } }),
  ]);

  return mobileJson({
    unread,
    total,
    notifications: notifications.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      type: n.type,
      typeLabel: NOTIFICATION_TYPES[n.type]?.label ?? n.type,
      link: n.link,
      read: n.read,
      createdAt: n.createdAt.toISOString(),
    })),
  });
}

/**
 * POST /api/mobile/notifications
 * Body: { id } لتعليم إشعار واحد كمقروء، أو { all: true } لتعليم الكل.
 */
export async function POST(request: Request) {
  const auth = await getMobileUser(request);
  if (!auth.user) return auth.response;
  const userId = auth.user.id;
  const body = await readJsonBody(request);

  if (body.all === true) {
    await prisma.notification.updateMany({ where: { userId, read: false }, data: { read: true } });
  } else {
    const id = str(body.id);
    if (!id) return mobileError("معرّف الإشعار مطلوب.", 400);
    const result = await prisma.notification.updateMany({
      where: { id, userId },
      data: { read: true },
    });
    if (result.count === 0) return mobileError("الإشعار غير موجود.", 404);
  }

  const unread = await prisma.notification.count({ where: { userId, read: false } });
  return mobileJson({ ok: true, unread });
}

/**
 * DELETE /api/mobile/notifications?id=...
 */
export async function DELETE(request: Request) {
  const auth = await getMobileUser(request);
  if (!auth.user) return auth.response;
  const userId = auth.user.id;
  const { searchParams } = new URL(request.url);
  let id = searchParams.get("id") ?? "";
  if (!id) {
    const body = await readJsonBody(request);
    id = str(body.id);
  }
  if (!id) return mobileError("معرّف الإشعار مطلوب.", 400);
  const result = await prisma.notification.deleteMany({ where: { id, userId } });
  if (result.count === 0) return mobileError("الإشعار غير موجود.", 404);
  const unread = await prisma.notification.count({ where: { userId, read: false } });
  return mobileJson({ ok: true, unread });
}
